{{/*
TechVantageSolutions Banking - shared Helm helpers.
The resource name is the chart name (e.g. "customer-api") regardless of the release name, because
other services address it through Kubernetes DNS (http://customer-api:8081). Do not change it casually.
*/}}

{{- define "banking.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{- define "banking.fullname" -}}
{{- default .Chart.Name .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{- define "banking.chart" -}}
{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/* Labels that never change for the life of a Deployment (used in selectors). */}}
{{- define "banking.selectorLabels" -}}
app.kubernetes.io/name: {{ include "banking.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{/* Full recommended label set. */}}
{{- define "banking.labels" -}}
helm.sh/chart: {{ include "banking.chart" . }}
{{ include "banking.selectorLabels" . }}
app.kubernetes.io/version: {{ .Values.image.tag | default .Chart.AppVersion | quote }}
app.kubernetes.io/component: {{ .Values.component | default "backend" }}
app.kubernetes.io/part-of: banking-operations-portal
app.kubernetes.io/managed-by: {{ .Release.Service }}
techvantage.io/environment: {{ .Values.environment | default "dev" | lower }}
{{- end }}

{{- define "banking.serviceAccountName" -}}
{{- if .Values.serviceAccount.create }}
{{- default (include "banking.fullname" .) .Values.serviceAccount.name }}
{{- else }}
{{- default "default" .Values.serviceAccount.name }}
{{- end }}
{{- end }}

{{/* Fully-qualified image reference. Repository and tag are mandatory: the pipeline always sets them. */}}
{{- define "banking.image" -}}
{{- $repo := required "image.repository is required (e.g. <account>.dkr.ecr.<region>.amazonaws.com/banking/customer-api)" .Values.image.repository -}}
{{- $tag := required "image.tag is required (immutable tag such as 1.0.0-42-a1b2c3d)" .Values.image.tag -}}
{{- printf "%s:%s" $repo $tag }}
{{- end }}
