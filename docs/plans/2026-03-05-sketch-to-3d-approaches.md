# Sketch 2D sucio -> 3D preciso (varios approaches)

Fecha: 2026-03-05  
Estado: analisis + base implementada en hero

## Objetivo de producto

1. Empezar con un plano que se vea dibujado a mano (lineas imperfectas, borrones, suciedad, cotas con tick diagonal).
2. Convertirlo a 3D de forma exacta en medidas y semantica (puerta != ventana).
3. Terminar en vista diagonal lista para generar imagen final con IA.
4. Repetir el proceso con multiples planos reales.

## Hallazgos de internet (aplicables al approach)

1. Maket indica que su recognizer de floorplans es util pero esta en BETA y puede cometer errores; recomiendan revision/edicion posterior.
2. Maket 2D->3D enfatiza conservar detalles y permitir vistas ajustables y walkthrough.
3. Drafted posiciona el resultado como set util para continuidad tecnica (planos, elevaciones, roof/electrical, schedules), no solo visual bonito.
4. Autodesk (Revit/AutoCAD) documenta ticks de cota, extension de linea de cota y witness lines; tambien existe `ARCHTICK` para tick diagonal.
5. Rough.js define controles claros para look manual (`roughness`, `bowing`, `seed`) con reproduccion deterministica.
6. Three.js recomienda `CanvasTexture` para texturas procedurales (papel/manchas) y `needsUpdate` cuando se actualiza el canvas.

## Approach A (recomendado para hoy): motor determinista + import asistido

Pipeline:
1. Ingreso de plano real (PNG/JPG/PDF).
2. Normalizacion de escala y ejes.
3. Construccion de `PlanSchema` (niveles, muros, aberturas) con editor asistido.
4. Validacion dura (reglas geometricas + semanticas).
5. Render 2D sucio controlado por seed.
6. Morph a 3D y cierre en camara diagonal fija.

Ventajas:
1. Menos errores absurdos.
2. Resultado repetible y depurable.
3. Ya esta alineado con lo que implementamos en el proyecto.

Riesgo:
1. Requiere correccion manual cuando la deteccion inicial falle.

## Approach B: CV clasico escalable (lineas + OCR + topologia)

Pipeline:
1. Preproceso (desruido, binarizacion, morfologia).
2. Deteccion de lineas y segmentos.
3. OCR de cotas y textos.
4. Reconstruccion topologica (grafo de muros/espacios).
5. Paso por validador estricto antes de render.

Ventajas:
1. Escala bien a muchos planos escaneados.
2. Mantiene control ingenieril.

Riesgo:
1. OCR y planos sucios requieren fallback manual.

## Approach C: BIM/CAD-first (maxima precision)

Pipeline:
1. Parseo DXF/IFC.
2. Mapeo a `PlanSchema`.
3. Validacion de consistencia.
4. Render 2D/3D.

Ventajas:
1. Precision alta y trazabilidad tecnica.
2. Menos ambiguedad semantica.

Riesgo:
1. No sirve para todos los casos (muchos clientes solo tienen imagen escaneada).

## Approach D: Hibrido IA + solver geometrico

Pipeline:
1. Modelo vision/LLM propone muros, puertas, ventanas y cotas.
2. Solver determinista corrige, ajusta y rechaza incoherencias.
3. Operador humano valida solo los conflictos.

Ventajas:
1. Mas automatizacion sin perder control.
2. Mejor balance velocidad/calidad para produccion.

Riesgo:
1. Mayor complejidad de infraestructura y monitoreo de calidad.

## Reglas minimas para "no hacer estupideces"

1. Toda abertura debe pertenecer a un muro existente (`wallId` valido).
2. La abertura debe quedar dentro del largo del muro host.
3. Puerta con `sillHeight = 0`; ventana con `sillHeight > 0`.
4. No solapar aberturas en el mismo muro.
5. Chequear alturas contra altura de muro y nivel.
6. Rechazar geometria con tolerancias inconsistentes.

## Recomendacion concreta

1. Hoy: consolidar Approach A end-to-end (lo mas confiable y entregable).
2. Siguiente fase: sumar componentes de Approach B para acelerar ingestion masiva.
3. Cuando tengamos DXF/IFC real: habilitar Approach C como ruta premium.

## Fuentes

- https://www.maket.ai/post/ai-floorplan-recognizer-upload-an-existing-plan-get-right-to-editing
- https://www.maket.ai/post/take-your-residential-plans-from-2d-to-3d-instantly
- https://www.drafted.ai/
- https://help.autodesk.com/cloudhelp/2022/ENU/Revit-DocumentPresent/files/GUID-238C9E71-F990-42AD-BE44-240D39F6F15E.htm
- https://help.autodesk.com/cloudhelp/2025/ENU/RevitLT-DocumentPresent/files/GUID-0AD483DF-3721-4F5E-96DB-720A80231620.htm
- https://help.autodesk.com/cloudhelp/2025/CHT/AutoCAD-Core/files/GUID-6E09DCCA-313F-4FF4-BB1B-F41B512B9CC9.htm
- https://github.com/rough-stuff/rough/wiki
- https://threejs.org/manual/en/canvas-textures.html
