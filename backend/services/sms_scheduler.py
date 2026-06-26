from __future__ import annotations

import asyncio
import logging
from datetime import datetime
from typing import Awaitable, Callable, Optional

from services.sms_messages import SMSResult, send_sms_via_messages_app, sms_history_store
from services.sms_templates import PatientContext, detect_template, generate_message

logger = logging.getLogger("biolens.sms_scheduler")


try:
    from apscheduler.schedulers.asyncio import AsyncIOScheduler
    from apscheduler.triggers.cron import CronTrigger
except Exception:  # pragma: no cover - fallback when dependency is not installed yet
    AsyncIOScheduler = None
    CronTrigger = None


class _FallbackScheduler:
    running = False

    def add_job(self, *args, **kwargs):
        return None

    def start(self):
        self.running = True

    def shutdown(self, wait: bool = False):
        self.running = False

    def get_job(self, job_id: str):
        return None


class SMSScheduler:
    def __init__(self):
        self.scheduler = AsyncIOScheduler(timezone="Europe/Paris") if AsyncIOScheduler else _FallbackScheduler()
        self._get_rdvs_demain: Optional[Callable[[], Awaitable[list]]] = None
        self._get_patient_context: Optional[Callable[[int], Awaitable[Optional[PatientContext]]]] = None
        self.started = False

    def register_data_providers(
        self,
        get_rdvs_demain: Callable[[], Awaitable[list]],
        get_patient_context: Callable[[int], Awaitable[Optional[PatientContext]]],
    ):
        self._get_rdvs_demain = get_rdvs_demain
        self._get_patient_context = get_patient_context

    def start(self):
        if self.started:
            return
        if AsyncIOScheduler and CronTrigger:
            self.scheduler.add_job(
                self._run_daily_reminders,
                CronTrigger(hour=18, minute=0, timezone="Europe/Paris"),
                id="daily_sms_reminders",
                replace_existing=True,
                max_instances=1,
            )
        self.scheduler.start()
        self.started = True
        logger.info("SMS scheduler demarre")

    def stop(self):
        if not self.started:
            return
        self.scheduler.shutdown(wait=False)
        self.started = False

    def next_run_time(self) -> str | None:
        job = self.scheduler.get_job("daily_sms_reminders")
        next_run = getattr(job, "next_run_time", None) if job else None
        return str(next_run) if next_run else None

    async def _run_daily_reminders(self) -> list[SMSResult]:
        if not self._get_rdvs_demain or not self._get_patient_context:
            logger.error("Providers SMS non enregistres")
            return []

        rdvs = await self._get_rdvs_demain()
        results: list[SMSResult] = []
        for rdv in rdvs:
            patient_id = int(rdv["patient_id"] if isinstance(rdv, dict) else rdv.patient_id)
            ctx = await self._get_patient_context(patient_id)
            if not ctx or not ctx.telephone:
                continue
            template = detect_template(ctx)
            message = generate_message(ctx, template)
            result = send_sms_via_messages_app(
                phone=ctx.telephone,
                message=message,
                patient_id=patient_id,
                patient_nom=ctx.prenom,
            )
            sms_history_store.save(
                patient_id=patient_id,
                patient_nom=ctx.prenom,
                message=message,
                phone=result.phone,
                dry_run=result.dry_run,
                template=template.value,
                success=result.success,
                status=result.status,
                error_message=result.error_message,
            )
            results.append(result)
            await asyncio.sleep(0.8)

        logger.info("[%s] rappels SMS termines : %s/%s", datetime.now().strftime("%H:%M"), sum(r.success for r in results), len(results))
        return results

    async def force_run_now(self) -> list[SMSResult]:
        return await self._run_daily_reminders()


sms_scheduler = SMSScheduler()
