from django.conf import settings
from django.urls import include, path, re_path
from django.views.generic import RedirectView
from django.views.static import serve

from care import api

api_urls = [
    path('estado', api.estado),
    path('entrar', api.entrar),
    path('entrar/demo', api.entrar_demo),
    path('sair', api.sair),
    path('sessao/renovar', api.renovar),
    path('avisos', api.avisos),
    path('avisos/<str:aviso>/status', api.aviso_status),
    path('pacientes', api.pacientes),
    path('convites', api.convites),
    path('convites/aceitar', api.convite_aceitar),
    path('contas', api.contas),
    path('contas/<str:conta>', api.contas),
    path('contas/<str:conta>/alternar', api.conta_alternar),
    path('prazos', api.prazos),
]

urlpatterns = [
    path('', RedirectView.as_view(url='/figma/index.html')),
    path('api/', include(api_urls)),
    # Site e painel estáticos, servidos pelo Django para ficarem na mesma origem da API (sessão e CSRF)
    re_path(r'^(?P<path>(?:figma|paginas|assets)/.+)$', serve, {'document_root': settings.BASE_DIR}),
]
