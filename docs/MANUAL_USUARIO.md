# Manual de Usuario — FinanZ V1.0.0

Bienvenido a **FinanZ**, tu plataforma web para controlar ingresos, gastos, presupuestos y metas de ahorro personales en **pesos colombianos (COP)**.

> **Nota importante:** Todas las cifras monetarias de la aplicación operan exclusivamente en **COP** (pesos colombianos). Por seguridad, en la versión V1.0.0 la recuperación automática de contraseña por correo electrónico no está habilitada.

---

## 1. Registro de Usuario

1. Ingresa a `http://localhost:5173/register` (o haz clic en **Crear cuenta** desde la pantalla de inicio).
2. Completa tu nombre completo, correo electrónico y una contraseña segura (mínimo 8 caracteres).
3. Al confirmar, tu cuenta queda creada con rol `USER` y podrás iniciar sesión inmediatamente.

## 2. Inicio de Sesión

1. Ingresa tu correo y contraseña en `/login`.
2. Si necesitas asistencia con una contraseña olvidada en esta versión académica, solicita el restablecimiento administrativo al administrador del entorno (el flujo automático por correo no está disponible en V1.0.0).

![Pantalla de Login FinanZ](assets/08-login-desktop.png)

## 3. Dashboard Principal

Al iniciar sesión verás el resumen consolidado de tu mes:
- **Ingresos totales**, **Gastos totales**, **Balance disponible** y **Ahorro acumulado** en COP.
- Gráficos de evolución mensual y distribución por categoría.
- Alertas automáticas cuando algún presupuesto supera el umbral configurado.

![Dashboard Principal](assets/01-dashboard-desktop.png)

## 4. Registro de Ingresos y 5. Registro de Gastos

1. Ve a **Transacciones** en el menú lateral.
2. Haz clic en **Nueva transacción**.
3. Selecciona el tipo (**Ingreso** o **Gasto**), el monto en **COP**, la categoría, la fecha y una descripción opcional.
4. Puedes filtrar tus movimientos por tipo, categoría, rango de fechas o texto, así como editarlos o eliminarlos en cualquier momento.

## 6. Categorías

1. Accede a **Categorías** desde el menú lateral.
2. Visualiza las categorías base del sistema y crea categorías personalizadas indicando nombre, tipo (`Ingreso` o `Gasto`) y color identificativo.

## 7. Presupuestos

1. En **Presupuestos**, haz clic en **Nuevo presupuesto**.
2. Selecciona una categoría de gasto, el mes/año y el límite mensual en **COP**.
3. La barra de progreso cambia automáticamente de color cuando te acercas o superas el 100% del presupuesto asignado.

![Módulo de Presupuestos](assets/05-budgets-desktop.png)

## 8. Metas de Ahorro y 9. Aportes

1. En **Metas**, crea un objetivo indicando título, monto objetivo en **COP** y fecha límite.
2. Para registrar progreso, selecciona **Aportar** sobre la meta e ingresa el valor en **COP**.
3. El sistema actualiza el monto acumulado y el porcentaje de avance de forma inmediata y segura.

![Módulo de Metas](assets/06-goals-desktop.png)

## 10. Estadísticas

1. Ingresa a **Estadísticas** para analizar comparativos mensuales de ingresos vs. gastos y la participación porcentual de cada categoría.

![Módulo de Estadísticas](assets/02-statistics-desktop.png)

## 11. Perfil y 12. Configuración

- En **Perfil**, consulta tu información de cuenta (nombre, correo, rol) y actualiza tus datos personales permitidos.
- En **Configuración**, revisa las preferencias de visualización y moneda activa (**COP**).

## 13. Cierre de Sesión

- Haz clic en **Cerrar sesión** en la barra superior o menú lateral.
- Tu sesión se cierra de forma segura e invalida el token JWT en el servidor para impedir reutilización posterior.
