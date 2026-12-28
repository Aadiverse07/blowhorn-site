{{- range .rows -}}
  {{- $schema := .schema -}}
  {{- $resolved := .resolved | default $schema -}}
  {{- $type := partial "rest-apis/schema-type.html" (dict "schema" $schema "schemas" $.schemas) -}}
  {{- printf "- `%s` — `%s`" .name $type -}}
  {{- if .required }}{{ printf " (required)" }}{{ end -}}
  {{- if and (reflect.IsMap $resolved) (index $resolved "deprecated") }}{{ printf " (deprecated)" }}{{ end -}}
  {{- printf "\n" -}}
  {{- $desc := "" -}}
  {{- if reflect.IsMap $schema -}}
    {{- $desc = index $schema "description" | default (index $resolved "description") | default "" -}}
  {{- end -}}
  {{- if .description }}{{ $desc = .description }}{{ end -}}
  {{- with $desc }}{{ printf "  %s\n" (replace . "\n" "\n  ") }}{{ end -}}
  {{- if reflect.IsMap $resolved -}}
    {{- with index $resolved "enum" }}{{ printf "  Allowed values: %s\n" (jsonify .) }}{{ end -}}
    {{- if isset $resolved "default" }}{{ printf "  Default: %s\n" (jsonify (index $resolved "default")) }}{{ end -}}
  {{- end -}}
{{- end -}}
{{- printf "\n" -}}
