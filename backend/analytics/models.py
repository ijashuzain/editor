"""Privacy-friendly usage counts.

Nothing here identifies a person. Events are added to per-day counters the moment
they arrive; no raw event, IP address, user agent or file is ever stored. Daily
unique visitors are counted with a hash of (random salt of the day, IP, user agent).
The salt and the hashes are deleted once the day is over, so a hash can't be
linked to anyone afterwards, not even by us.
"""

from django.db import models


class DailyStat(models.Model):
    """How many times something happened on a day. Empty string means 'not set'."""

    day = models.DateField()
    kind = models.CharField(max_length=8)  # "view" or "action"
    path = models.CharField(max_length=120, blank=True, default="")
    tool = models.CharField(max_length=60, blank=True, default="")
    action = models.CharField(max_length=16, blank=True, default="")
    referrer = models.CharField(max_length=100, blank=True, default="")
    country = models.CharField(max_length=2, blank=True, default="")
    device = models.CharField(max_length=8, blank=True, default="")
    count = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["day", "kind", "path", "tool", "action", "referrer", "country", "device"],
                name="analytics_dailystat_unique",
            )
        ]
        indexes = [models.Index(fields=["day", "kind"])]


class DailyTotal(models.Model):
    """Unique visitors per day, and how many of them loaded a file or downloaded."""

    day = models.DateField(primary_key=True)
    visitors = models.PositiveIntegerField(default=0)
    engaged = models.PositiveIntegerField(default=0)


class DailySalt(models.Model):
    """Random salt for today's visitor hashes. Deleted the next day."""

    day = models.DateField(primary_key=True)
    value = models.CharField(max_length=64)


class Visitor(models.Model):
    """Today's anonymous visitor hashes, only to count each visitor once. Deleted the next day."""

    day = models.DateField()
    hash = models.CharField(max_length=32)
    engaged = models.BooleanField(default=False)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["day", "hash"], name="analytics_visitor_unique")]
