"""Shared travel assistant logic for the local AI service and serverless API."""
import os
import httpx

SUGGESTIONS = {
    'اصفهان': 'میدان نقش جهان و کاخ چهلستون',
    'شیراز': 'حافظیه و باغ ارم',
    'تهران': 'کاخ گلستان و پل طبیعت',
}


class ProviderError(Exception):
    """A safe, non-sensitive provider error code."""


def reply(destination, message):
    key = os.environ.get('GROQ_API_KEY', '').strip()
    if not key:
        suggestion = SUGGESTIONS.get(destination, 'جاذبه‌های محلی مقصد')
        return {'reply': (
            f'برای سفر به {destination}، می‌توانید {suggestion} را بررسی کنید. '
            'پیش از حرکت، ساعت بازدید و شرایط مسیر را بررسی کنید. '
            'این پاسخ نمونه است؛ هنوز از مدل زبانی یا اطلاعات زنده استفاده نمی‌کند.'
        ), 'mode': 'demo'}
    model = os.environ.get('GROQ_MODEL', 'openai/gpt-oss-20b').strip() or 'openai/gpt-oss-20b'
    payload = {
        'model': model,
        'messages': [
            {'role': 'system', 'content': 'تو دستیار سفر فارسی تریپلند هستی. پاسخ کاربردی و مختصر بده. به اطلاعات زنده، مکان‌های تأییدنشده، زمان سفر، ساعات کاری و قیمت‌ها دسترسی نداری؛ هرگز آنها را قطعی وانمود نکن و توصیه کن پیش از سفر بررسی شوند. برای مسیر و ترافیک کاربر را به نشان ارجاع بده. از ارائه جزئیات شخصی غیرضروری خودداری کن.'},
            {'role': 'user', 'content': f'مقصد انتخاب‌شده: {destination}\nپرسش کاربر: {message}'},
        ],
        'max_completion_tokens': 700,
        'temperature': 0.4,
    }
    try:
        response = httpx.post('https://api.groq.com/openai/v1/chat/completions', headers={'Authorization': f'Bearer {key}'}, json=payload, timeout=25.0)
        response.raise_for_status()
        result = response.json()['choices'][0]['message']['content']
        if not isinstance(result, str) or not result.strip():
            raise ValueError('Empty model response')
        return {'reply': result.strip(), 'mode': 'llm'}
    except httpx.HTTPStatusError as exc:
        status = exc.response.status_code
        code = 'provider_rejected' if status in (401, 403) else 'provider_rate_limited' if status == 429 else 'provider_unavailable'
        raise ProviderError(code) from None
    except (httpx.ConnectError, httpx.TimeoutException):
        raise ProviderError('provider_unreachable') from None
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError):
        raise ProviderError('provider_unavailable') from None
