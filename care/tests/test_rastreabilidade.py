"""Casos de teste da matriz de rastreabilidade (docs/RASTREABILIDADE.md).

Cada teste é um caso CT-xx: passa pela API real (/api/...), confere o resultado
esperado na resposta e no banco. Todos os dados são fictícios.
"""
import json
from datetime import timedelta

from django.test import TestCase
from django.utils import timezone

from care.models import History, Link, Microarea, Notification, Patient, Supply, Unit, User

SENHA = 'ficticia-2026'


class RastreabilidadeTests(TestCase):
    def setUp(self):
        unidade = Unit.objects.create(name='UBS Fictícia Jardim das Flores')
        area = Microarea.objects.create(unit=unidade, name='07')
        mk = User.objects.create_user
        self.farmacia = mk('lia.farmacia@ficticio.exemplo', SENHA, role='pharmacy', unit=unidade, name='Lia')
        self.acs = mk('beto.acs@ficticio.exemplo', SENHA, role='acs', unit=unidade, microarea=area, name='Beto')
        self.familiar = mk('rosa.familia@ficticio.exemplo', SENHA, role='notifier', name='Rosa')
        self.insulina = Supply.objects.create(unit=unidade, name='Insulina NPH 100 UI/mL', category='insulin')
        self.paciente = Patient.objects.create(code='P-0901', initials='T. M.', microarea=area)
        self.paciente.supplies.set([self.insulina])
        Link.objects.create(patient=self.paciente, notifier=self.familiar, created_by=self.acs)

    def entrar(self, user):
        self.client.logout()
        self.assertEqual(self.post('entrar', {'email': user.email, 'senha': SENHA}).status_code, 200)

    def post(self, url, dados=None):
        return self.client.post('/api/' + url, json.dumps(dados or {}), content_type='application/json')

    def registrar(self, dias=2):
        return self.post('avisos', {'pacienteId': 'P-0901', 'insumo': 'Insulina NPH 100 UI/mL', 'categoria': 'insulina',
                                    'dataFalta': str(timezone.localdate() - timedelta(days=dias)), 'observacao': 'Acabou no fim de semana.'})

    def test_ct01_registro_de_falta(self):
        """RN02, RN04, RN05, RN09 · RF05, RF06, RF07, RF13 · POST /api/avisos."""
        self.entrar(self.familiar)
        r = self.registrar(dias=2)
        self.assertEqual(r.status_code, 201)
        nid = r.json()['ok']
        aviso = self.client.get('/api/estado').json()['notificacoes'][0]
        self.assertEqual(aviso['id'], nid)
        self.assertEqual(aviso['status'], 'Pendente')
        self.assertEqual(aviso['categoria'], 'insulina')
        self.assertEqual(aviso['prioridade'], {'total': 7, 'peso': 5, 'dias': 2, 'extra': 0})
        self.assertEqual([h['status'] for h in aviso['historico']], ['Pendente'])
        self.assertEqual(aviso['criadoPor'], f'U{self.familiar.pk}')
        # RF06: o segundo envio devolve o aviso aberto, sem criar outro
        r2 = self.registrar(dias=2)
        self.assertEqual((r2.status_code, r2.json()), (200, {'duplicada': nid}))
        self.assertEqual(Notification.objects.count(), 1)
        self.assertEqual(History.objects.count(), 1)

    def test_ct02_transicao_invalida_de_status(self):
        """RN06, RN07 · RF10, RF11, RF12 · POST /api/avisos/<id>/status."""
        self.entrar(self.familiar)
        nid = self.registrar().json()['ok']
        url = f'avisos/{nid}/status'
        self.entrar(self.farmacia)
        # Tentativa sem sucesso só vale a partir de "Saiu para entrega"
        r = self.post(url, {'acao': 'sem_sucesso', 'motivo': 'Ninguém em casa.'})
        self.assertEqual((r.status_code, r.json()), (400, {'erro': 'Transição não permitida.'}))
        n = Notification.objects.get()
        self.assertEqual((n.status, n.first_response_at), ('pending', None))
        self.assertEqual(n.history.count(), 1)
        # Entregue é final: não avança nem cancela
        for _ in range(3):
            self.assertEqual(self.post(url, {'acao': 'avancar'}).status_code, 200)
        for dados in ({'acao': 'avancar'}, {'acao': 'cancelar', 'motivo': 'Engano.'}):
            r = self.post(url, dados)
            self.assertEqual((r.status_code, r.json()), (400, {'erro': 'Notificações finalizadas não podem ser alteradas.'}))
        n.refresh_from_db()
        self.assertEqual(n.status, 'delivered')
        self.assertEqual(n.history.count(), 4)

    def test_ct03_acao_de_perfil_sem_permissao(self):
        """RN01, RN06, RN07 · RF01, RF10, RF12 · POST /api/avisos/<id>/status."""
        self.entrar(self.familiar)
        nid = self.registrar().json()['ok']
        url = f'avisos/{nid}/status'
        for user, dados in ((self.familiar, {'acao': 'avancar'}), (self.acs, {'acao': 'avancar'}), (self.acs, {'acao': 'cancelar', 'motivo': 'Teste.'})):
            self.entrar(user)
            r = self.post(url, dados)
            self.assertEqual((r.status_code, r.json()), (403, {'erro': 'Você não tem permissão para esta ação.'}), (user.email, dados))
        n = Notification.objects.get()
        self.assertEqual((n.status, n.first_response_at), ('pending', None))
        self.assertEqual(n.history.count(), 1)
