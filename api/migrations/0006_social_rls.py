from django.db import migrations

def lock(apps, editor):
    if editor.connection.vendor == "postgresql":
        for t in ["api_group", "api_membership", "api_post", "api_report", "api_block", "api_note"]:
            editor.execute(f"ALTER TABLE {t} ENABLE ROW LEVEL SECURITY")

class Migration(migrations.Migration):
    dependencies = [("api", "0005_social")]
    operations = [migrations.RunPython(lock, migrations.RunPython.noop)]
