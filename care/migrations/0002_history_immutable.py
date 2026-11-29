from django.db import migrations

SQL = [
    "CREATE TRIGGER IF NOT EXISTS history_no_update BEFORE UPDATE ON care_history BEGIN SELECT RAISE(ABORT, 'Historico imutavel'); END;",
    "CREATE TRIGGER IF NOT EXISTS history_no_delete BEFORE DELETE ON care_history BEGIN SELECT RAISE(ABORT, 'Historico imutavel'); END;",
]
DROP = ['DROP TRIGGER IF EXISTS history_no_update;', 'DROP TRIGGER IF EXISTS history_no_delete;']
PG_SQL = [
    "CREATE OR REPLACE FUNCTION history_immutable() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'Historico imutavel'; END; $$ LANGUAGE plpgsql;",
    "DROP TRIGGER IF EXISTS history_no_update ON care_history;",
    "DROP TRIGGER IF EXISTS history_no_delete ON care_history;",
    "CREATE TRIGGER history_no_update BEFORE UPDATE ON care_history FOR EACH ROW EXECUTE FUNCTION history_immutable();",
    "CREATE TRIGGER history_no_delete BEFORE DELETE ON care_history FOR EACH ROW EXECUTE FUNCTION history_immutable();",
]
PG_DROP = ['DROP TRIGGER IF EXISTS history_no_update ON care_history;', 'DROP TRIGGER IF EXISTS history_no_delete ON care_history;']


def statements(vendor, sqlite, postgres):
    if vendor == 'sqlite':
        return sqlite
    if vendor == 'postgresql':
        return postgres
    raise RuntimeError(f'Gatilhos de historico imutavel nao implementados para {vendor}')


def run(sqlite, postgres):
    def apply(apps, schema_editor):
        for statement in statements(schema_editor.connection.vendor, sqlite, postgres):
            schema_editor.execute(statement)
    return apply


class Migration(migrations.Migration):
    dependencies = [('care', '0001_initial')]
    operations = [migrations.RunPython(run(SQL, PG_SQL), run(DROP, PG_DROP))]
