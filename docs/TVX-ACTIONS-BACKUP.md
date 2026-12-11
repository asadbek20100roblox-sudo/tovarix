# Резервная копия Tvx через GitHub Actions

Workflow запускается вручную только из ветки `main`. Обычный запуск проверяет шифрование и восстановление синтетических данных. Реальный запуск использует `pg_dump` PostgreSQL 17 через TLS и Session pooler, держит согласованный снимок в режиме чтения, шифрует архив GnuPG AES-256 и восстанавливает его в PostgreSQL без сети. После сравнения строк, контрольных сумм и политик RLS зашифрованный архив загружается в закрытый бакет тестового Supabase. Workflow скачивает его обратно и сравнивает побайтово.

Публичный GitHub не хранит архив в Actions artifacts и не выводит диагностические данные PostgreSQL. Изолированный контейнер использует tmpfs, а архив на runner остаётся зашифрованным. Рабочий Tvx используется только на чтение. Опубликованные приложения, настройки рабочего Supabase и история миграций не меняются.

## Настройка с телефона

Откройте GitHub и Supabase в Chrome. Если меню не видно, включите **Версия для ПК**.

1. В [тестовом Supabase](https://supabase.com/dashboard/project/cbedwukhyxnokakbfewg/storage/buckets) откройте **Storage → New bucket**, назовите его `tvx-encrypted-backups` и оставьте **Public bucket** выключенным.
2. На [странице окружений GitHub](https://github.com/asadbek20100roblox-sudo/tovarix/settings/environments) создайте окружение `tvx-backup`. В **Deployment branches and tags** выберите **Selected branches and tags** и разрешите только ветку `main`. Добавьте следующие значения через **Environment secrets → Add secret**.
3. Откройте [Tvx encrypted backup](https://github.com/asadbek20100roblox-sudo/tovarix/actions/workflows/tvx-backup.yml), нажмите **Run workflow** и выберите `main`. Сначала можно оставить флажок **Back up working Tvx** выключенным. Для рабочего дампа включите его и нажмите зелёную **Run workflow**.
4. После зелёного результата с сообщением `PASS: isolated restore and stored ciphertext verified` откройте приватный бакет и сохраните файл `.dump.gpg` в своём защищённом хранилище. Храните пароль шифрования отдельно. Следите за лимитами Free и вручную управляйте сроком хранения старых копий. Workflow отклоняет файлы больше 50 МиБ до загрузки.

| Точное имя Secret | Что вставить |
| --- | --- |
| `TVX_DB_POOLER_HOST` | Только **Host** из **Connect → Session pooler** рабочего проекта `zocckgjhgzaxzqoggjfe`. Пример формы `aws-0-ap-southeast-2.pooler.supabase.com`. Без `https://`, порта, логина и пароля. |
| `TVX_DB_PASSWORD` | Действующий пароль базы **рабочего** Tvx. Логин `postgres.zocckgjhgzaxzqoggjfe` и порт 5432 заданы в скрипте. |
| `TVX_BACKUP_PASSPHRASE` | Случайный пароль длиной минимум 32 символа без переносов строк. Создайте и сохраните его в менеджере паролей. Потеря пароля делает архив нечитаемым. |
| `TVX_BACKUP_STORAGE_SERVICE_ROLE` | Legacy API key **service_role** только от **тестового** проекта `cbedwukhyxnokakbfewg`. Используйте ключ из **Settings → API Keys → Legacy API Keys**. Скрипт проверяет, что ключ относится к этому тестовому проекту, и отклоняет публичный бакет. |

[Рабочий Tvx](https://supabase.com/dashboard/project/zocckgjhgzaxzqoggjfe) · [Ключи тестового проекта](https://supabase.com/dashboard/project/cbedwukhyxnokakbfewg/settings/api-keys)

## Объём проверки

Копируются схемы `public`, `commerce_private`, `auth`, `storage`, `supabase_migrations` и `extensions` с их данными, владельцами и ACL в логическом архиве. Изолированное восстановление проверяет выбранные схемы, содержимое строк, наличие таблиц и представлений, RLS и политики. Объекты файлового хранилища, Vault, служебные схемы Supabase и настройки платформы требуют отдельной процедуры. Этот workflow не применяет 14 ожидающих миграций и не даёт разрешения на публикацию v1.0.0.
