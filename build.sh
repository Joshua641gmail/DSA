#!/usr/bin/env bash
set -e
pip install -r requirements.txt
(cd web && npm install && npm run build)
python manage.py collectstatic --noinput
python manage.py migrate
