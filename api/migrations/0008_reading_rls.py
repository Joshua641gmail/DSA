from django.db import migrations

def lock(apps, editor):
    if editor.connection.vendor == "postgresql":
        editor.execute("ALTER TABLE api_chunk ENABLE ROW LEVEL SECURITY")

class Migration(migrations.Migration):
    dependencies = [("api", "0007_reading")]
    operations = [migrations.RunPython(lock, migrations.RunPython.noop)]
