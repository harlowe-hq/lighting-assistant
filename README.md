# Harlowe Lighting Assistant

The [3D Lighting Studio](https://harlowe-hq.github.io/lighting-assistant/) opens with a [gold band](https://harlowe-hq.github.io/lighting-assistant/?studio=ring), a Mini II 20W and a Blade 5. Choose **Play setup** to see the first reflection move and a second highlight appear. Try a [ceramic bottle](https://harlowe-hq.github.io/lighting-assistant/?studio=bottle) or a [marble portrait](https://harlowe-hq.github.io/lighting-assistant/?studio=bust) to explore shadows on different surfaces.

Drag a numbered light around the subject. Adjust its distance, elevation, power and color. Each light offers the controls available for its model. Use **Change light** to compare models at the same camera exposure and position. Drag the divider across the shot to see the difference. Choose **Compare** and **Set current as A** to hold one setup while trying several alternatives.

Build a setup with one to six lights from 13 models. **View setup** lists the active equipment and links to the corresponding kits. **Save setup** exports a PNG with the shot, overhead diagram, distances and settings.

Choose **Photo mode** to bring the lighting settings into the [photo editor](photo.html?scene=portrait&lang=en) in the same tab. It uses a separate depth estimate to preview lighting on a sample or your own picture. Choose **Back to 3D** to return to the original studio setup. Existing photo, variant and reviewer links are retained. The previous [gold study](photo.html?scene=gold&lang=en) and [earlier assistant](classic.html) remain available.

3D runs locally with WebGL 2. Published output and available beam readings guide relative comparisons. Effective emitting areas, falloff, color, shadows and surface reflections are estimates. The diagram enlarges small subjects and compresses distances. Confirm light placement, color and exposure on set.

## Review a setup

[Open the demo](https://harlowe-hq.github.io/lighting-assistant/) and choose **Feedback**. You can mark a spot in the preview and describe anything that seems unrealistic, confusing or hard to reproduce.

On the online demo, type your comment and choose **Send feedback**. No sign-in is needed. You can add your name or leave it blank. Harlowe receives the comment, optional name, current lighting setup and any marked position. Your photo and file name stay on your device. A reference appears once the note has been saved.

If the connection drops, retry the same note to confirm delivery. You can also use **Copy feedback** to paste the note into a chat or use **Share** on supported devices. With either option, choose the recipient and send it yourself.

## Run locally

Serve the repository root with `python3 -m http.server 8000 --bind 127.0.0.1` and open [the local preview](http://127.0.0.1:8000/). No build step or API key is needed.

In photo mode, sample depth maps ship with the page. For your own shot, choose **Open photo**, select the subject and setup, then choose **Inspect photo**. Switch to **Preview** to adjust the lights immediately. A first estimate uses color boundaries and position. A busy background or a subject at the edge may confuse it.

The first personal photo starts a background download of about 25 MB for more detailed depth estimation. Later photos in this tab reuse the model. The app processes photos on your device.

## Credits

Harlowe product and scene imagery belongs to its respective rights holders. See [asset credits](assets/credits.txt) for image sources, Tabler Icons and font licenses. See [3D credits](studio-3d/credits.txt) for geometry, textures and simulation assumptions. The on-demand bundle in `depth.js` includes the Depth Anything V2 Small and ONNX Runtime Web notices.
