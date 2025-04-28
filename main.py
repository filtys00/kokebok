from flask import Flask, render_template, request, redirect, url_for
import sqlite3
import json

app = Flask(__name__)

@app.route('/', methods=['GET'])
def index():
    return render_template('index.html')