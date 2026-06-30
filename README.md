# Optimus CUPS (Windows)

Rellena automáticamente la columna **"Fecha Finalización"** de la hoja **OFERTAS**:
busca cada CUPS en el portal de Optimus y escribe la fecha (último cambio de
comercializadora; si no hay, última modificación de contrato).

## ⬇️ Descargar

👉 **[Descargar la última versión](../../releases/latest)** → `optimus-cups-windows.zip`
(carpeta lista para usar; lleva el navegador dentro, no hay que instalar nada).

## Instalación (una sola vez) — sigue el orden

1. **ANTES de descomprimir:** clic derecho en el ZIP → **Propiedades** →
   marca **Desbloquear** → **Aceptar**. (Si no, Windows puede bloquear el navegador interno.)
2. Descomprime en una **ruta corta**, por ejemplo `C:\optimus-cups`.
   **No** lo pongas en "Archivos de programa" ni en una carpeta de OneDrive muy larga.

## Uso

- **Primera vez:** doble clic en **`login.bat`**. Se abre el navegador; inicia
  sesión en el portal. Si pide un código de seguridad, llega al correo
  **INFO@ZEUS-ENERGIA.COM** (solo la primera vez: el equipo queda recordado).
- **Para rellenar:** doble clic en **`run.bat`**. Hace el trabajo solo.

## Si Windows o el antivirus se quejan

- **"Windows protegió tu PC"** → pulsa **Más información** → **Ejecutar de todos modos**.
- Si el antivirus bloquea algo, pide a IT que excluya la carpeta `C:\optimus-cups`.
- Para comprobar la instalación (sin tocar el portal), en una ventana de comandos
  dentro de la carpeta: `optimus-cups.exe --selftest` → debe decir **SELFTEST OK**.
