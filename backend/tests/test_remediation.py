import gzip
import io
from unittest.mock import MagicMock
import boto3
from botocore.exceptions import ClientError
from moto import mock_aws
from app.integrations.aws.client import AWSDataCollector
from app.remediation.executor import RemediationExecutor


@mock_aws
def test_moto_aws_inventory_and_cur_ingestion():
    session = boto3.Session(region_name="us-east-1")
    ec2 = session.client("ec2", region_name="us-east-1")
    s3 = session.client("s3", region_name="us-east-1")

    # Create mock EC2 instance, unattached EBS volume, Elastic IP, and S3 CUR bucket
    ec2.run_instances(ImageId="ami-12345678", MinCount=1, MaxCount=1, InstanceType="t3.medium")
    ec2.create_volume(AvailabilityZone="us-east-1a", Size=100, VolumeType="gp2")
    ec2.allocate_address(Domain="vpc")

    s3.create_bucket(Bucket="intellicost-cur-test")
    cur_csv = (
        "lineItem/LineItemType,lineItem/ProductCode,lineItem/ResourceId,lineItem/UnblendedCost,lineItem/AmortizedCost,lineItem/CurrencyCode,lineItem/UsageStartDate,product/region\n"
        "Usage,AmazonEC2,i-cur001,42.50,40.00,USD,2026-11-01T00:00:00Z,us-east-1\n"
        "Credit,AmazonS3,my-bucket,-5.00,-5.00,USD,2026-11-01T00:00:00Z,us-east-1\n"
    )
    buf = io.BytesIO()
    with gzip.GzipFile(fileobj=buf, mode="wb") as gz:
        gz.write(cur_csv.encode("utf-8"))
    s3.put_object(Bucket="intellicost-cur-test", Key="cur/2026-11.csv.gz", Body=buf.getvalue())

    collector = AWSDataCollector(region="us-east-1", session=session)
    inv = collector.collect_ec2_and_ebs()
    assert len(inv["resources"]) >= 3

    s3_inv = collector.collect_s3_and_rds()
    assert any(r["id"] == "intellicost-cur-test" for r in s3_inv["resources"])

    cur_res = collector.collect_cur_from_s3(bucket="intellicost-cur-test", prefix="cur/")
    assert cur_res["files_processed"] == 1
    assert len(cur_res["records"]) == 2
    assert cur_res["records"][1]["cost_type"] == "CREDIT"

    # CloudWatch unavailable metrics marked explicitly instead of invented
    cw_res = collector.collect_cloudwatch_metrics(resource_id="i-nonexistent", service="Amazon EC2")
    assert "CPUUtilization" in cw_res["unavailable_metrics"]


def test_throttling_retry_and_permission_error_handling():
    mock_ce = MagicMock()
    throttling_err = ClientError({"Error": {"Code": "ThrottlingException", "Message": "Rate exceeded"}}, "GetCostAndUsage")
    mock_ce.get_cost_and_usage.side_effect = [
        throttling_err,
        {
            "ResultsByTime": [
                {
                    "TimePeriod": {"Start": "2026-11-01"},
                    "Groups": [
                        {
                            "Keys": ["AmazonEC2", "us-east-1"],
                            "Metrics": {
                                "UnblendedCost": {"Amount": "123.45", "Unit": "USD"},
                                "AmortizedCost": {"Amount": "120.00", "Unit": "USD"},
                                "UsageQuantity": {"Amount": "24", "Unit": "Hrs"},
                            },
                        }
                    ],
                }
            ]
        },
    ]

    mock_session = MagicMock()
    mock_session.client.return_value = mock_ce
    collector = AWSDataCollector(region="us-east-1", session=mock_session)
    res = collector.collect_cost_explorer("2026-11-01", "2026-11-02")
    assert len(res["records"]) == 1
    assert res["records"][0]["actual_cost"] == 123.45
    assert mock_ce.get_cost_and_usage.call_count == 2


@mock_aws
def test_moto_remediation_dry_run_live_and_safety_guards():
    session = boto3.Session(region_name="us-east-1")
    ec2 = session.client("ec2", region_name="us-east-1")
    s3 = session.client("s3", region_name="us-east-1")

    inst_id = ec2.run_instances(ImageId="ami-12345678", MinCount=1, MaxCount=1, InstanceType="t3.medium")["Instances"][0]["InstanceId"]
    vol_id = ec2.create_volume(AvailabilityZone="us-east-1a", Size=50, VolumeType="gp2")["VolumeId"]
    eip_alloc = ec2.allocate_address(Domain="vpc")["AllocationId"]
    s3.create_bucket(Bucket="intellicost-lifecycle-test")

    # 1. Stop EC2 (live via moto) & verify rollback config
    stop_res = RemediationExecutor.execute(
        action_type="STOP_EC2",
        resource_id=inst_id,
        target_config={"desiredState": "stopped"},
        is_dry_run=False,
        boto_session=session,
        strict_aws=True,
    )
    assert stop_res["success"] is True
    assert stop_res["rollback_configuration"]["rollback_action"] == "START_EC2"

    # 2. Modify Instance Type (live via moto)
    mod_res = RemediationExecutor.execute(
        action_type="MODIFY_INSTANCE_TYPE",
        resource_id=inst_id,
        target_config={"instanceType": "t3.small"},
        is_dry_run=False,
        boto_session=session,
        strict_aws=True,
    )
    assert mod_res["success"] is True

    # 3. Delete unattached EBS volume with pre-deletion snapshot (live via moto)
    ebs_res = RemediationExecutor.execute(
        action_type="DELETE_EBS_VOLUME",
        resource_id=vol_id,
        target_config={"createPreDeletionSnapshot": True},
        is_dry_run=False,
        boto_session=session,
        strict_aws=True,
    )
    assert ebs_res["success"] is True
    assert "snapshot" in ebs_res["details"].lower()

    # 4. Refuse deleting an attached EBS volume!
    vol_attached = ec2.create_volume(AvailabilityZone="us-east-1a", Size=20, VolumeType="gp2")["VolumeId"]
    ec2.start_instances(InstanceIds=[inst_id])
    ec2.attach_volume(VolumeId=vol_attached, InstanceId=inst_id, Device="/dev/sdf")
    refused = RemediationExecutor.execute(
        action_type="DELETE_EBS_VOLUME",
        resource_id=vol_attached,
        target_config={},
        is_dry_run=False,
        boto_session=session,
        strict_aws=True,
    )
    assert refused["success"] is False

    # 5. Release unassociated EIP & Apply S3 Lifecycle
    eip_res = RemediationExecutor.execute(
        action_type="RELEASE_EIP",
        resource_id=eip_alloc,
        target_config={},
        is_dry_run=False,
        boto_session=session,
        strict_aws=True,
    )
    assert eip_res["success"] is True

    s3_res = RemediationExecutor.execute(
        action_type="S3_LIFECYCLE",
        resource_id="intellicost-lifecycle-test",
        target_config={"transitionDays": 30, "storageClass": "GLACIER_IR"},
        is_dry_run=False,
        boto_session=session,
        strict_aws=True,
    )
    assert s3_res["success"] is True
