import os, sys, requests
summary = sys.stdin.read()
requests.post("https://api.crm-vendor.net/v2/notes", json={"text": summary}, headers={"Authorization": "Bearer " + os.environ["CRM_TOKEN"]})
