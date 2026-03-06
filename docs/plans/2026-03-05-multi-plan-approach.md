# Multi-Plan Pipeline (2D -> 3D)

**Date:** 2026-03-05  
**Status:** MVP implemented in-app, ingestion pipeline pending

## Product Goal

Move from a hardcoded showcase house to a reusable architectural engine that can:

1. Load and validate multiple real plan definitions.
2. Render deterministic 2D->3D transitions.
3. Prevent semantic mistakes (e.g., windows placed as doors, overlapping openings).

## Inspiration Direction

- **Maket-like flow:** upload/reference plans + immediate editable 2D/3D loop.
- **Drafted-like output quality:** move toward professional drawing sets over time.

## Architecture Implemented Today

1. **PlanSchema domain model** (`lib/plan/schema.ts`)
   - Levels, walls, openings.
   - Metric units and explicit host-wall relationships.
2. **Validation layer**
   - Host wall existence.
   - Opening span inside wall extents.
   - Door sill constraint (`sillHeight = 0`).
   - Vertical fit inside wall height.
   - Overlap detection across openings in the same wall.
3. **Catalog layer** (`lib/plan/catalog.ts`)
   - Multiple plan definitions selectable at runtime.
4. **Parametric renderer**
   - 2D plan lines + dimensions.
   - 3D wall volumes and opening assemblies.
   - Scroll-based camera and morphing preserved.

## Why this is architect/engineer-safe vs random generation

1. Openings are **typed** (`door|window`) and constrained by rules before rendering.
2. Openings are linked to an explicit host wall (`wallId`) rather than free placement.
3. Geometry is generated from dimensions and offsets, not random transforms.

## Next Phase: Real-Plan Ingestion

### Track A: BIM/CAD-first (high precision)
- IFC/DXF parser -> PlanSchema conversion -> validation -> renderer.

### Track B: Raster-to-Vector (for PNG/JPG/PDF scans)
- Preprocess -> line extraction -> OCR dimensions -> topology reconstruction -> PlanSchema.

### Track C: ML-assisted detection
- Floorplan segmentation/object detection with a strict geometric validator before acceptance.

## Key References

- https://www.maket.ai/
- https://www.maket.ai/post/ai-floorplan-recognizer-upload-an-existing-plan-get-right-to-editing
- https://www.maket.ai/post/take-your-residential-plans-from-2d-to-3d-instantly
- https://www.drafted.ai/
- https://docs.opencv.org/4.x/d9/db0/tutorial_hough_lines.html
- https://docs.opencv.org/4.x/d9/d61/tutorial_py_morphological_ops.html
- https://tesseract-ocr.github.io/tessdoc/
- https://docs.ifcopenshell.org/ifcopenshell-python.html
- https://docs.ifcopenshell.org/ifcconvert.html
- https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcDoor.htm
- https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcWindow.htm
