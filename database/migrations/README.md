# 数据库迁移说明

按编号顺序执行 SQL 文件。

```bash
psql -h localhost -U sa -d sa -f 001_create_users_and_roles.sql
psql -h localhost -U sa -d sa -f 002_seed_roles_and_admin.sql
psql -h localhost -U sa -d sa -f 003_create_entities_and_areas.sql
psql -h localhost -U sa -d sa -f 004_create_time_series.sql
psql -h localhost -U sa -d sa -f 005_create_events_and_alerts.sql
psql -h localhost -U sa -d sa -f 006_seed_sprint2.sql
psql -h localhost -U sa -d sa -f 007_create_views.sql
psql -h localhost -U sa -d sa -f 008_create_ontology.sql
```

Windows PowerShell 可一次性执行：

```powershell
Get-ChildItem -Filter "*.sql" | Sort-Object Name | ForEach-Object {
  psql -h localhost -U sa -d sa -f $_.FullName
}
```
