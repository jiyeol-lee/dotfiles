# Python conventions

## General

### Assertion helper names

Do name assertion helpers for every constraint they enforce, not just the positive behavior when they also forbid other behavior. Split independent assertions if that makes the test clearer.

```python
# Do
def assert_catalog_lookup_only(calls):
    assert "get_catalog" in calls
    assert "get_report" not in calls

# Not
def assert_catalog_lookup(calls):
    assert "get_catalog" in calls
    assert "get_report" not in calls
```

### Names for indexes

Do name collections of positions as indexes, not as the objects those positions identify.

```python
# Do
decision_indexes: list[int] = [0, 2]

# Not
decisions = [0, 2]
```

### Required configuration

Do validate mandatory configuration at initialization, not treat missing configuration as a recoverable operation failure or bypass validation for tests. Tests should supply required configuration. This does not apply to optional services.

```python
# Do
class ApiClient:
    def __init__(self, base_url):
        if not base_url:
            raise ValueError("API_BASE_URL is required")
        self.base_url = base_url

# Not
class ApiClient:
    def __init__(self, base_url):
        self.base_url = base_url

    def execute(self):
        if not self.base_url:
            return "Service unavailable"
```

## Django

### Narrowed serializers

Do reuse existing serializer behavior and nested structure while narrowing fields to the downstream contract, not copy field declarations or flatten nested values. Inherit the existing `Meta` and narrow nested serializers too when the downstream schema supports only some nested fields. Reuse does not mean exposing every source field.

```python
# Do
class ExportSettingsSerializer(SettingsSerializer):
    class Meta(SettingsSerializer.Meta):
        fields = ["locale"]


class ExportAccountSerializer(AccountSerializer):
    settings = ExportSettingsSerializer(read_only=True)

    class Meta(AccountSerializer.Meta):
        fields = ["name", "settings"]


# Not
class ExportAccountSerializer(serializers.ModelSerializer):
    name = serializers.CharField()
    locale = serializers.CharField(source="settings.locale")

    class Meta:
        model = Account
        fields = ["name", "locale"]
```

### Shared view context

Do share business selection and serializer-context logic when multiple views need it, not copy the same conditionals into each view. Put the helper in the existing domain helper module and merge its result with the normal request serializer context.

```python
# Do, in each view that needs the same alias-selection rules
def get_serializer_context(self):
    context = super().get_serializer_context()
    context.update(get_alias_context(self.account))
    return context

# Not, repeated in multiple views
def get_serializer_context(self):
    context = super().get_serializer_context()
    if self.account.use_local_aliases:
        context["aliases"] = self.account.aliases.all()
    else:
        context["aliases"] = self.account.organization.aliases.all()
    return context
```

### Inferred model fields

Do let `ModelSerializer` infer model field constraints and use `Meta.extra_kwargs` for required deviations, not add stricter custom fields without a requirement. Keep harmless standard conversions. Model-derived length, blank, and required settings need no duplicate declarations.

```python
# Do, for a model notes field whose whitespace must be preserved
class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = Profile
        fields = ["notes"]
        extra_kwargs = {"notes": {"trim_whitespace": False}}

# Not, when standard string conversion is acceptable
class StrictNotesField(serializers.CharField):
    def to_internal_value(self, data):
        if not isinstance(data, str):
            self.fail("invalid")
        return super().to_internal_value(data)
```
