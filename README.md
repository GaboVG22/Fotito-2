# Editor de Mantel Inteligente

Aplicación web local para eliminar visualmente un mantel desde una foto y reemplazarlo por otro material.

## Funciones principales

- Carga de imagen de mesa con mantel.
- Selección manual del mantel mediante polígono.
- Reconstrucción aproximada de la mesa usando tonos y textura del borde del área seleccionada.
- Ventana de vista previa para el nuevo material o textura.
- Aplicación de nuevo mantel con presets:
  - Tela / mantel opaco.
  - Vidrio transparente.
  - Lino rugoso.
  - Vinilo / plástico.
  - Imagen personalizada.
- Adaptación visual al relieve e iluminación de la mesa reconstruida.
- Control de opacidad, escala, brillo, suavizado de borde, relieve e iteraciones de relleno.
- Exportación del resultado en PNG.

## Cómo usar

1. Abrir `index.html` en Chrome, Edge o Firefox.
2. Cargar la foto de la mesa con mantel.
3. Hacer clic sobre la imagen para marcar los vértices del mantel.
4. Presionar **Cerrar polígono**.
5. Presionar **Desaparecer mantel**.
6. Cargar una imagen de textura o elegir un preset de material.
7. Presionar **Aplicar nuevo mantel**.
8. Ajustar controles y volver a aplicar si se requiere.
9. Presionar **Exportar PNG**.

## Nota técnica

La eliminación del mantel se realiza con un algoritmo local de reconstrucción por vecinos y muestreo de borde. No usa inteligencia artificial externa ni servidores. Para resultados profesionales en fotografías complejas, se recomienda tomar una imagen con buena iluminación, definir cuidadosamente el polígono y usar un borde suavizado entre 10 y 25 px.
