#!/bin/sh
# Construye y publica una imagen con Kaniko en un Job aislado.
# Kaniko descomprime las etapas en su propio contenedor; si se ejecuta dentro
# del pod de Jenkins, reemplaza el rootfs de Jenkins (y borra git/kubectl).
#
# Uso:
#   TAG=20260101000000 REGISTRY=10.20.0.8:30500 \
#     ./scripts/kaniko-job.sh api backend/Dockerfile
#   ... ./scripts/kaniko-job.sh web frontend/Dockerfile "VITE_X=valor"
set -eu

KUBECONFIG=${KUBECONFIG:-/var/jenkins_home/tools/kubeconfig}
export KUBECONFIG

NOMBRE=${1:?Falta el nombre de la imagen}
DOCKERFILE=${2:?Falta el Dockerfile}
BUILD_ARG=${3:-}
TAG=${TAG:?Falta TAG}
REGISTRY=${REGISTRY:?Falta REGISTRY}
NS=${JOB_NAMESPACE:-jenkins}
WORKSPACE_SUBPATH=${WORKSPACE_SUBPATH:-workspace/aquachile-main}
JOB="kaniko-${TAG}-${NOMBRE}"

BUILD_ARG_LINE=""
for par in $BUILD_ARG; do
  BUILD_ARG_LINE="${BUILD_ARG_LINE}            - \"--build-arg=${par}\"
"
done

if [ "${DRY_RUN:-0}" = "1" ]; then
  cat <<EOF
apiVersion: batch/v1
kind: Job
metadata:
  name: ${JOB}
  namespace: ${NS}
spec:
  backoffLimit: 0
  activeDeadlineSeconds: 1800
  ttlSecondsAfterFinished: 600
  template:
    spec:
      # La red del pod no llega a mirror.gcr.io; el nodo sí.
      hostNetwork: true
      restartPolicy: Never
      containers:
        - name: kaniko
          image: gcr.io/kaniko-project/executor:v1.23.2-debug
          args:
            - "--context=dir:///workspace"
            - "--dockerfile=/workspace/${DOCKERFILE}"
            - "--destination=${REGISTRY}/aquachile-${NOMBRE}:${TAG}"
            - "--insecure"
            - "--insecure-pull"
            - "--snapshot-mode=redo"
${BUILD_ARG_LINE}
          volumeMounts:
            - name: workspace
              mountPath: /workspace
              subPath: ${WORKSPACE_SUBPATH}
              readOnly: true
            - name: docker-config
              mountPath: /kaniko/.docker
              readOnly: true
      volumes:
        - name: workspace
          persistentVolumeClaim:
            claimName: jenkins-home
        - name: docker-config
          secret:
            secretName: zot-push
            items:
              - key: .dockerconfigjson
                path: config.json
EOF
  exit 0
fi

kubectl -n "$NS" delete job "$JOB" --ignore-not-found >/dev/null 2>&1 || true
cat <<EOF | kubectl -n "$NS" apply -f -
apiVersion: batch/v1
kind: Job
metadata:
  name: ${JOB}
  namespace: ${NS}
spec:
  backoffLimit: 0
  activeDeadlineSeconds: 1800
  ttlSecondsAfterFinished: 600
  template:
    spec:
      # La red del pod no llega a mirror.gcr.io; el nodo sí.
      hostNetwork: true
      restartPolicy: Never
      containers:
        - name: kaniko
          image: gcr.io/kaniko-project/executor:v1.23.2-debug
          args:
            - "--context=dir:///workspace"
            - "--dockerfile=/workspace/${DOCKERFILE}"
            - "--destination=${REGISTRY}/aquachile-${NOMBRE}:${TAG}"
            - "--insecure"
            - "--insecure-pull"
            - "--snapshot-mode=redo"
${BUILD_ARG_LINE}
          volumeMounts:
            - name: workspace
              mountPath: /workspace
              subPath: ${WORKSPACE_SUBPATH}
              readOnly: true
            - name: docker-config
              mountPath: /kaniko/.docker
              readOnly: true
      volumes:
        - name: workspace
          persistentVolumeClaim:
            claimName: jenkins-home
        - name: docker-config
          secret:
            secretName: zot-push
            items:
              - key: .dockerconfigjson
                path: config.json
EOF

echo "Job ${JOB} creado; esperando a Kaniko..."
i=0
S=""
F=""
while [ "$i" -lt 180 ]; do
  S=$(kubectl -n "$NS" get job "$JOB" -o jsonpath='{.status.succeeded}' 2>/dev/null || true)
  F=$(kubectl -n "$NS" get job "$JOB" -o jsonpath='{.status.failed}' 2>/dev/null || true)
  [ "$S" = "1" ] && break
  [ "${F:-0}" -gt 0 ] && break
  i=$((i + 1))
  sleep 10
done

if [ "${S:-}" != "1" ]; then
  echo "Kaniko falló para ${NOMBRE}:${TAG}."
  kubectl -n "$NS" logs -l "job-name=${JOB}" --tail=200 || true
  kubectl -n "$NS" delete job "$JOB" --ignore-not-found || true
  exit 1
fi

kubectl -n "$NS" logs -l "job-name=${JOB}" --tail=20 || true
kubectl -n "$NS" delete job "$JOB" --ignore-not-found || true
echo "Imagen ${NOMBRE}:${TAG} publicada."
