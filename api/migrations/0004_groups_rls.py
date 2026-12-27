from django.db import migrations

def lock(apps, editor):
    if editor.connection.vendor == "postgresql":
        for t in ["api_group", "api_member"]:
            editor.execute(f"ALTER TABLE {t} ENABLE ROW LEVEL SECURITY")

class Migration(migrations.Migration):
    dependencies = [("api", "0003_groups")]
    operations = [migrations.RunPython(lock, migrations.RunPython.noop)]
