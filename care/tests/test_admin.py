from django.test import TestCase
from django.urls import reverse

from care.models import History, Invitation, Notification, User
from .test_domain import Fixtures


class AdminTests(Fixtures, TestCase):
    def setUp(self):
        self.build_data()
        self.root = User.objects.create_superuser('root@test.example', 'Ficticia-medki!72935')
        self.client.force_login(self.root)
        self.n = self.new_notification()

    def test_superuser_needs_no_role_prompt(self):
        self.assertEqual(self.root.role, User.Role.NOTIFIER)
        self.assertTrue(self.root.is_staff and self.root.is_superuser)

    def test_changelists_load(self):
        for model in ['unit', 'microarea', 'user', 'supply', 'patient', 'link', 'invitation', 'notification', 'history']:
            with self.subTest(model=model):
                self.assertEqual(self.client.get(reverse(f'admin:care_{model}_changelist')).status_code, 200)

    def test_notification_and_history_are_read_only(self):
        self.assertEqual(self.client.get(reverse('admin:care_notification_add')).status_code, 403)
        response = self.client.post(reverse('admin:care_notification_change', args=[self.n.pk]), {'status': 'delivered'})
        self.assertEqual(response.status_code, 403)
        self.n.refresh_from_db()
        self.assertEqual(self.n.status, Notification.Status.PENDING)
        history = History.objects.filter(notification=self.n).first()
        self.assertEqual(self.client.post(reverse('admin:care_history_delete', args=[history.pk]), {'post': 'yes'}).status_code, 403)

    def test_invitation_token_is_hidden(self):
        invitation = Invitation.objects.create(patient=self.patient, email='x@test.example', created_by=self.acs)
        response = self.client.get(reverse('admin:care_invitation_change', args=[invitation.pk]))
        self.assertEqual(response.status_code, 200)
        self.assertNotContains(response, invitation.token)

    def test_user_form_enforces_role_rules(self):
        data = {'email': 'acs-sem-area@test.example', 'role': 'acs', 'unit': self.unit.pk, 'password1': 'Ficticia-medki!72935', 'password2': 'Ficticia-medki!72935'}
        response = self.client.post(reverse('admin:care_user_add'), data)
        self.assertEqual(response.status_code, 200)
        self.assertFalse(User.objects.filter(email='acs-sem-area@test.example').exists())
        response = self.client.post(reverse('admin:care_user_add'), {**data, 'microarea': self.area.pk})
        self.assertEqual(response.status_code, 302)
        self.assertTrue(User.objects.get(email='acs-sem-area@test.example').check_password('Ficticia-medki!72935'))

    def test_admin_static_is_served(self):
        self.assertEqual(self.client.get('/static/admin/css/base.css').status_code, 200)
