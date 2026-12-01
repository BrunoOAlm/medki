from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.forms import UserChangeForm, UserCreationForm

from .models import History, Invitation, Link, Microarea, Notification, Patient, Supply, Unit, User

admin.site.site_header = 'MedKi — Administração'
admin.site.site_title = 'MedKi admin'
admin.site.index_title = 'Gestão do sistema'


class SoLeitura:
    """Só consulta. Avisos e histórico mudam apenas pelos serviços, que registram autor, horário e permissões."""

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Unit)
class UnitAdmin(admin.ModelAdmin):
    list_display = ['name', 'response_days', 'delivery_days']
    search_fields = ['name']


@admin.register(Microarea)
class MicroareaAdmin(admin.ModelAdmin):
    list_display = ['name', 'unit']
    list_filter = ['unit']
    search_fields = ['name']


class ContaNovaForm(UserCreationForm):
    class Meta:
        model = User
        fields = ['email', 'name', 'role', 'unit', 'microarea', 'responsible']


class ContaForm(UserChangeForm):
    class Meta:
        model = User
        fields = '__all__'


@admin.register(User)
class ContaAdmin(UserAdmin):
    form = ContaForm
    add_form = ContaNovaForm
    list_display = ['email', 'name', 'role', 'unit', 'microarea', 'responsible', 'is_active', 'is_staff']
    list_filter = ['role', 'unit', 'is_active', 'is_staff', 'responsible']
    search_fields = ['email', 'name']
    ordering = ['email']
    list_select_related = ['unit', 'microarea']
    fieldsets = [
        (None, {'fields': ['email', 'password']}),
        ('Perfil', {'fields': ['name', 'role', 'unit', 'microarea', 'responsible']}),
        ('Acesso', {'fields': ['is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions']}),
        ('Datas', {'fields': ['last_login', 'date_joined']}),
    ]
    add_fieldsets = [(None, {'classes': ['wide'], 'fields': ['email', 'name', 'role', 'unit', 'microarea', 'responsible', 'password1', 'password2']})]
    readonly_fields = ['last_login', 'date_joined']


@admin.register(Supply)
class SupplyAdmin(admin.ModelAdmin):
    list_display = ['name', 'category', 'medication', 'unit']
    list_filter = ['unit', 'category', 'medication']
    search_fields = ['name']


@admin.register(Patient)
class PatientAdmin(admin.ModelAdmin):
    list_display = ['code', 'initials', 'microarea', 'unidade']
    list_filter = ['microarea__unit', 'microarea']
    search_fields = ['code', 'initials']
    filter_horizontal = ['supplies']
    list_select_related = ['microarea__unit']

    @admin.display(description='Unidade', ordering='microarea__unit__name')
    def unidade(self, obj):
        return obj.microarea.unit


@admin.register(Link)
class LinkAdmin(admin.ModelAdmin):
    list_display = ['patient', 'notifier', 'created_by', 'created_at']
    search_fields = ['patient__code', 'notifier__email']
    raw_id_fields = ['patient', 'notifier']
    exclude = ['created_by']
    list_select_related = ['patient', 'notifier', 'created_by']

    def has_change_permission(self, request, obj=None):
        return False  # vínculo se cria ou se remove; não se troca de paciente

    def save_model(self, request, obj, form, change):
        obj.created_by = request.user
        super().save_model(request, obj, form, change)


@admin.register(Invitation)
class InvitationAdmin(SoLeitura, admin.ModelAdmin):
    list_display = ['patient', 'email', 'created_by', 'created_at', 'accepted_at', 'valido']
    search_fields = ['email', 'patient__code']
    exclude = ['token']  # quem tem o token aceita o convite
    list_select_related = ['patient', 'created_by']

    @admin.display(description='Válido', boolean=True)
    def valido(self, obj):
        return obj.valid


class HistoryInline(SoLeitura, admin.TabularInline):
    model = History
    fields = ['created_at', 'previous_status', 'status', 'author', 'reason']
    readonly_fields = fields
    extra = 0


@admin.register(Notification)
class NotificationAdmin(SoLeitura, admin.ModelAdmin):
    list_display = ['id', 'patient', 'supply', 'status', 'unidade', 'opened_at', 'atrasado']
    list_filter = ['status', 'category', 'patient__microarea__unit']
    search_fields = ['patient__code', 'patient__initials', 'supply__name']
    date_hierarchy = 'opened_at'
    list_select_related = ['patient__microarea__unit', 'supply']
    readonly_fields = ['opened_at', 'first_response_at', 'closed_at', 'response_due', 'delivery_due']
    inlines = [HistoryInline]

    @admin.display(description='Unidade', ordering='patient__microarea__unit__name')
    def unidade(self, obj):
        return obj.patient.microarea.unit

    @admin.display(description='Em atraso', boolean=True)
    def atrasado(self, obj):
        return obj.overdue


@admin.register(History)
class HistoryAdmin(SoLeitura, admin.ModelAdmin):
    list_display = ['notification', 'previous_status', 'status', 'author', 'created_at']
    list_filter = ['status']
    search_fields = ['notification__patient__code', 'author__email']
    list_select_related = ['notification', 'author']
