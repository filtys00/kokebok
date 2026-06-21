FROM python:3.13-slim

WORKDIR /app

COPY requirements.txt /app
RUN pip install --no-cache-dir -r requirements.txt

COPY . /app

ENTRYPOINT ["flask", "--app=main.py", "run", "--host=0.0.0.0", "--port=5000"]
