from django.utils.cache import patch_cache_control


class NoStoreApi:
    """API answers depend on who asks and change at any time. Browsers may otherwise cache some
    (a 410 Gone is cacheable by default), so a station registered again kept seeing "revoked"."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if request.path.startswith("/api/") and not response.has_header("Cache-Control"):
            patch_cache_control(response, no_store=True)
        return response
