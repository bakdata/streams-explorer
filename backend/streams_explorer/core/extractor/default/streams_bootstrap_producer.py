from __future__ import annotations

from typing import TYPE_CHECKING

from lightkube.resources.batch_v1 import CronJob, Job

import streams_explorer.core.k8s_app as k8s
from streams_explorer.core.extractor.extractor import ProducerAppExtractor

if TYPE_CHECKING:
    from streams_explorer.core.k8s_app import K8sAppCronJob, K8sAppJob


class StreamsBootstrapProducer(ProducerAppExtractor):
    def on_job_parsing(self, job: Job) -> K8sAppJob | None:
        producer = k8s.K8sAppJob(job)

        # filter out Jobs created by CronJobs
        if producer.metadata.ownerReferences:
            for owner_reference in producer.metadata.ownerReferences:
                if owner_reference.kind == "CronJob":
                    return None

        if producer.is_streams_app():
            return producer

    def on_cron_job_parsing(self, cron_job: CronJob) -> K8sAppCronJob | None:
        producer = k8s.K8sAppCronJob(cron_job)
        if producer.is_streams_app():
            return producer
