from django.db import migrations

def lock(apps, editor):
    # Blocks Supabase's public Data API; Django (table owner) is unaffected.
    if editor.connection.vendor == "postgresql":
        for t in ["api_plan", "api_course", "api_card", "api_activity", "django_migrations"]:
            editor.execute(f"ALTER TABLE {t} ENABLE ROW LEVEL SECURITY")

class Migration(migrations.Migration):
    dependencies = [("api", "0001_initial")]
    operations = [migrations.RunPython(lock, migrations.RunPython.noop)]
