FROM python:3.13-slim

WORKDIR /app

RUN --mount=type=bind,source=requirements.txt,target=/app/requirements.txt \
    pip install --no-cache-dir -r /app/requirements.txt

COPY importers/importer-* /app/importers/
COPY static /app/static/
COPY templates /app/templates/
COPY .env /app/
COPY *.py /app/
COPY *.sql /app/

EXPOSE 5000

ENTRYPOINT ["gunicorn", "--bind=0.0.0.0:5000", "main:app"]
