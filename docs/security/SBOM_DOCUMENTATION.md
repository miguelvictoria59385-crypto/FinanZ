# DocumentaciÃ³n SBOM (CycloneDX) â€” FinanZ V1.0

Fecha: 2026-12-03
EstÃ¡ndar: **CycloneDX (JSON / XML)**

---

## 1. Inventario Generado en Fase 06-D

Los artefactos SBOM se generan fuera del repositorio Git (`C:\Users\Miguel\.finanz-backups\sbom\` localmente, y como artefactos de CI en `.github/workflows/ci.yml`) para evitar ensuciar el control de versiones con archivos generados de gran tamaÃ±o:

| Componente | Herramienta utilizada | Formato | Archivo local de referencia | TamaÃ±o observado |
|---|---|---|---|---:|
| Frontend (`finanz-frontend`) | `@cyclonedx/cyclonedx-npm` | CycloneDX JSON | `C:\Users\Miguel\.finanz-backups\sbom\frontend-bom.cdx.json` | 702,812 bytes |
| Backend (`finanz-api`) | `org.cyclonedx:cyclonedx-maven-plugin:2.9.1:makeAggregateBom` | CycloneDX JSON & XML | `C:\Users\Miguel\.finanz-backups\sbom\backend-bom.cdx.json` / `.xml` | 233,444 / 210,525 bytes |

---

## 2. Comandos Reproducibles

### Frontend
```bash
cd frontend
npx --yes @cyclonedx/cyclonedx-npm --output-file ../frontend-bom.cdx.json
```

### Backend (Docker Maven)
```bash
docker run --rm -v maven_repo:/root/.m2 -v "${PWD}/backend:/app" -w /app maven:3.9-eclipse-temurin-17 \
  mvn -q org.cyclonedx:cyclonedx-maven-plugin:2.9.1:makeAggregateBom -DoutputDirectory=/app/target/sbom -DoutputName=backend-bom.cdx
```

---

## 3. IntegraciÃ³n en CI/CD

El flujo `.github/workflows/ci.yml` regenera automÃ¡ticamente ambos SBOM en los jobs `frontend-qa` y `backend-qa` y los publica como artefactos con retenciÃ³n de 14 dÃ­as (`frontend-qa-artifacts`, `backend-qa-artifacts`).

