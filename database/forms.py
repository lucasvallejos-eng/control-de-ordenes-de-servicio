from django import forms
from .models import Product, Order


class ProductForm(forms.ModelForm):
    class Meta:
        model = Product
        fields = [
            'empresa',
            'nombre_equipo',
            'costo_verificacion',
            'costo_reparacion',
            'costo_limpieza',
            'descripcion',
        ]
        widgets = {
            'nombre_equipo': forms.TextInput(attrs={
                'class': 'w-full px-4 py-3 rounded-xl border text-base md:text-lg outline-none font-medium',
                'placeholder': 'Ej. Smart TV 43", Monitor LED...',
                'style': 'border-color: #D1CBC0; background: #FAFAF8; color: #1A1410;',
            }),
            'costo_verificacion': forms.NumberInput(attrs={
                'class': 'w-full pl-9 pr-4 py-3 rounded-xl border text-base md:text-lg font-mono font-bold outline-none text-right',
                'placeholder': '0',
                'min': '0',
                'style': 'border-color: #D1CBC0; background: #FAFAF8; color: #1A1410;',
            }),
            'costo_reparacion': forms.NumberInput(attrs={
                'class': 'w-full pl-9 pr-4 py-3 rounded-xl border text-base md:text-lg font-mono font-bold outline-none text-right',
                'placeholder': '0',
                'min': '0',
                'style': 'border-color: #D1CBC0; background: #FAFAF8; color: #1A1410;',
            }),
            'costo_limpieza': forms.NumberInput(attrs={
                'class': 'w-full pl-9 pr-4 py-3 rounded-xl border text-base md:text-lg font-mono font-bold outline-none text-right',
                'placeholder': 'Opcional',
                'min': '0',
                'style': 'border-color: #D1CBC0; background: #FAFAF8; color: #1A1410;',
            }),
            'descripcion': forms.Textarea(attrs={
                'class': 'w-full px-4 py-3 rounded-xl border text-base outline-none font-medium resize-none',
                'rows': 3,
                'placeholder': 'Observaciones técnicas o especificaciones...',
                'style': 'border-color: #D1CBC0; background: #FAFAF8; color: #1A1410;',
            }),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['nombre_equipo'].required = True
        self.fields['costo_verificacion'].required = True
        self.fields['costo_reparacion'].required = True
        self.fields['costo_limpieza'].required = False
        self.fields['descripcion'].required = False

    def clean_costo_limpieza(self):
        costo = self.cleaned_data.get('costo_limpieza')
        if costo in (None, ''):
            return 0
        return costo


class OrderForm(forms.ModelForm):
    class Meta:
        model = Order
        fields = [
            "cliente",
            "nro_empresa",
            "cliente_particular",
            "telefono",
            "producto",
            "serie",
            "condicion",
            "accesorios",
            "defecto",
            "tipo",
        ]

    def clean(self):
        cleaned_data = super().clean()
        cliente = cleaned_data.get("cliente")
        nro_empresa = (cleaned_data.get("nro_empresa") or "").strip()
        cliente_particular = (cleaned_data.get("cliente_particular") or "").strip()
        telefono = (cleaned_data.get("telefono") or "").strip()

        if cliente not in {"Particular", ""} and not nro_empresa:
            self.add_error("nro_empresa", "El número de OT de empresa es obligatorio.")
        if cliente == "Particular" and not cliente_particular:
            self.add_error("cliente_particular", "El nombre del cliente particular es obligatorio.")
        if cliente == "Particular" and not telefono:
            self.add_error("telefono", "El número de teléfono es obligatorio para particulares.")
        if telefono and not telefono.isdigit():
            self.add_error("telefono", "El número de teléfono solo puede contener números.")
        return cleaned_data

    def clean_defecto(self):
        defecto = (self.cleaned_data.get("defecto") or "").strip()
        if not defecto:
            raise forms.ValidationError("El defecto reportado es obligatorio.")
        if len(defecto) > 5000:
            raise forms.ValidationError("El defecto no puede superar 5.000 caracteres.")
        return defecto
