"""Initial migration for the Event model."""

from decimal import Decimal
import uuid

from django.conf import settings
import django.core.validators
from django.db import migrations, models
import django.db.models.deletion
from django.db.models import F, Q
from django.db.models.functions import Lower


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="Event",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4,
                        editable=False,
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                ("event_code", models.CharField(max_length=50, unique=True)),
                ("name", models.CharField(max_length=255)),
                ("description", models.TextField(blank=True, default="")),
                ("venue", models.CharField(max_length=255)),
                (
                    "category",
                    models.CharField(
                        choices=[
                            ("CONCERT", "Concert"),
                            ("CONFERENCE", "Conference"),
                            ("SPORTS", "Sports"),
                            ("THEATRE", "Theatre"),
                            ("OTHER", "Other"),
                        ],
                        max_length=20,
                    ),
                ),
                ("event_datetime", models.DateTimeField()),
                (
                    "ticket_price",
                    models.DecimalField(
                        decimal_places=2,
                        max_digits=10,
                        validators=[
                            django.core.validators.MinValueValidator(Decimal("0.00"))
                        ],
                    ),
                ),
                ("total_seats", models.PositiveIntegerField()),
                ("available_seats", models.PositiveIntegerField()),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "created_by",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="created_events",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "verbose_name": "event",
                "verbose_name_plural": "events",
                "ordering": ["event_datetime", "name"],
            },
        ),
        migrations.AddIndex(
            model_name="event",
            index=models.Index(fields=["event_datetime"], name="idx_event_datetime"),
        ),
        migrations.AddIndex(
            model_name="event",
            index=models.Index(fields=["category"], name="idx_event_category"),
        ),
        migrations.AddIndex(
            model_name="event",
            index=models.Index(
                fields=["category", "event_datetime"],
                name="idx_event_cat_datetime",
            ),
        ),
        migrations.AddIndex(
            model_name="event",
            index=models.Index(fields=["name"], name="idx_event_name"),
        ),
        migrations.AddIndex(
            model_name="event",
            index=models.Index(fields=["venue"], name="idx_event_venue"),
        ),
        migrations.AddIndex(
            model_name="event",
            index=models.Index(fields=["ticket_price"], name="idx_event_ticket_price"),
        ),
        migrations.AddConstraint(
            model_name="event",
            constraint=models.UniqueConstraint(
                Lower("event_code"),
                name="unique_event_code_ci",
            ),
        ),
        migrations.AddConstraint(
            model_name="event",
            constraint=models.CheckConstraint(
                condition=~Q(event_code=""),
                name="event_code_not_empty",
            ),
        ),
        migrations.AddConstraint(
            model_name="event",
            constraint=models.CheckConstraint(
                condition=~Q(name=""),
                name="event_name_not_empty",
            ),
        ),
        migrations.AddConstraint(
            model_name="event",
            constraint=models.CheckConstraint(
                condition=Q(
                    category__in=[
                        "CONCERT",
                        "CONFERENCE",
                        "SPORTS",
                        "THEATRE",
                        "OTHER",
                    ]
                ),
                name="valid_event_category",
            ),
        ),
        migrations.AddConstraint(
            model_name="event",
            constraint=models.CheckConstraint(
                condition=Q(ticket_price__gte=Decimal("0.00")),
                name="event_ticket_price_non_negative",
            ),
        ),
        migrations.AddConstraint(
            model_name="event",
            constraint=models.CheckConstraint(
                condition=Q(total_seats__gte=0),
                name="event_total_seats_non_negative",
            ),
        ),
        migrations.AddConstraint(
            model_name="event",
            constraint=models.CheckConstraint(
                condition=Q(available_seats__gte=0),
                name="event_available_seats_non_negative",
            ),
        ),
        migrations.AddConstraint(
            model_name="event",
            constraint=models.CheckConstraint(
                condition=Q(available_seats__lte=F("total_seats")),
                name="event_available_seats_lte_total_seats",
            ),
        ),
    ]
