{{- $schemas := .schemas | default dict -}}
{{- range $ctype, $media := .content -}}
  {{- $schema := index $media "schema" | default dict -}}
  {{- $resolved := partial "rest-apis/schema-resolve.html" (dict "schema" $schema "schemas" $schemas) -}}
  {{- $rows := partial "rest-apis/schema-fields.html" (dict "schema" $schema "schemas" $schemas) -}}
  {{- printf "**Content type:** `%s`\n\n" $ctype -}}
  {{- with and (reflect.IsMap $resolved) (index $resolved "description") }}{{ printf "%s\n\n" . }}{{ end -}}
  {{- printf "**Schema:** `%s`\n\n" (partial "rest-apis/schema-type.html" (dict "schema" $schema "schemas" $schemas)) -}}
  {{- if $rows -}}
    {{- partial "rest-apis/markdown-fields.md" (dict "rows" $rows "schemas" $schemas) -}}
  {{- else if and (reflect.IsMap $resolved) (or (index $resolved "oneOf") (index $resolved "anyOf")) -}}
    {{- range (or (index $resolved "oneOf") (index $resolved "anyOf")) -}}
      {{- printf "**Variant:** %s\n\n" (index . "title" | default (partial "rest-apis/schema-type.html" (dict "schema" . "schemas" $schemas))) -}}
      {{- $variantRows := partial "rest-apis/schema-fields.html" (dict "schema" . "schemas" $schemas) -}}
      {{- partial "rest-apis/markdown-fields.md" (dict "rows" $variantRows "schemas" $schemas) -}}
    {{- end -}}
  {{- end -}}
  {{- with partial "rest-apis/example.html" $media -}}
    {{- printf "**Example:**\n\n````%s\n%s\n````\n\n" (cond (strings.Contains $ctype "json") "json" "text") . -}}
  {{- end -}}
{{- end -}}
