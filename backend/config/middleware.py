"""Custom HTTP middleware helpers for BookNova local development & CORS Private Network Access."""


class CorsPrivateNetworkMiddleware:
    """Allow Chrome/Edge Private Network Access preflights targeting localhost/127.0.0.1."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if (
            request.method == 'OPTIONS'
            and request.headers.get('Access-Control-Request-Private-Network') == 'true'
        ):
            response['Access-Control-Allow-Private-Network'] = 'true'
        return response
