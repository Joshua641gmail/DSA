from pathlib import Path
BASE_DIR=Path(__file__).resolve().parent.parent
SECRET_KEY="development-only-key"
DEBUG=True
ALLOWED_HOSTS=["localhost","127.0.0.1"]
ROOT_URLCONF="config.urls"
INSTALLED_APPS=["django.contrib.contenttypes","django.contrib.staticfiles"]
MIDDLEWARE=["django.middleware.common.CommonMiddleware"]
WSGI_APPLICATION="config.wsgi.application"
DATABASES={"default":{"ENGINE":"django.db.backends.sqlite3","NAME":BASE_DIR/"db.sqlite3"}}
STATIC_URL="static/"
