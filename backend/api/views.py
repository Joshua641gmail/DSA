import json
from django.http import JsonResponse
from django.views.decorators.http import require_GET, require_POST
from django.views.decorators.csrf import csrf_exempt
from .services import analyse_text

@require_GET
def health(request):
    return JsonResponse({"status": "ok", "service": "LVI API", "version": "0.1.0"})

@csrf_exempt
@require_POST
def analyze(request):
    try:
        payload = json.loads(request.body.decode("utf-8") or "{}")
        text = payload.get("text", "")
        if not isinstance(text, str):
            return JsonResponse({"error": "The text field must be a string."}, status=400)
        result = analyse_text(text)
        return JsonResponse({"ok": True, "analysis": result})
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Request must contain valid JSON."}, status=400)
    except ValueError as exc:
        return JsonResponse({"error": str(exc)}, status=400)

@csrf_exempt
@require_POST
def contact(request):
    try:
        payload = json.loads(request.body.decode("utf-8") or "{}")
        name = str(payload.get("name", "")).strip()
        email = str(payload.get("email", "")).strip()
        message = str(payload.get("message", "")).strip()
        if not name or not email or not message:
            return JsonResponse({"error": "Name, email and message are required."}, status=400)
        # Starter endpoint: intentionally does not store or email submitted data.
        return JsonResponse({"ok": True, "message": "Thanks. The demo endpoint received your message, but email delivery is not configured."})
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Request must contain valid JSON."}, status=400)
