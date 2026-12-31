#target photoshop

app.bringToFront();

if (app.documents.length === 0) {
    alert("Open an image first.");
} else {
    var doc = app.activeDocument;

    function main() {
        alert("Running copy-pixels version. No Select Subject. No layer mask.");

        var sourceLayer = getSourceLayer();

        if (sourceLayer.isBackgroundLayer) {
            sourceLayer.isBackgroundLayer = false;
            sourceLayer.name = "Source";
        }

        sourceLayer.visible = true;
        doc.activeLayer = sourceLayer;

        loadRgbBrightnessAsSelection();
        invertSelection();

        try {
            doc.selection.copy();
        } catch (e) {
            alert("Copy failed. Make sure the Source layer is visible and has pixels.");
            return;
        }

        var pastedLayer = doc.paste();
        pastedLayer.name = "Isolated Subject - White Removed";

        try {
            doc.selection.deselect();
        } catch (e2) {}

        sourceLayer.visible = false;
        pastedLayer.visible = true;
        doc.activeLayer = pastedLayer;

        alert("Done. Subject layer created without a layer mask.");
    }

    function getSourceLayer() {
        var found = findLayerByName("Source");

        if (found !== null) {
            return found;
        }

        return doc.activeLayer;
    }

    function loadRgbBrightnessAsSelection() {
        var desc = new ActionDescriptor();

        var refSelection = new ActionReference();
        refSelection.putProperty(charIDToTypeID("Chnl"), charIDToTypeID("fsel"));
        desc.putReference(charIDToTypeID("null"), refSelection);

        var refRgb = new ActionReference();
        refRgb.putEnumerated(
            charIDToTypeID("Chnl"),
            charIDToTypeID("Chnl"),
            charIDToTypeID("RGB ")
        );
        desc.putReference(charIDToTypeID("T   "), refRgb);

        executeAction(charIDToTypeID("setd"), desc, DialogModes.NO);
    }

    function invertSelection() {
        executeAction(charIDToTypeID("Invs"), undefined, DialogModes.NO);
    }

    function findLayerByName(layerName) {
        for (var i = 0; i < doc.layers.length; i++) {
            var found = searchLayer(doc.layers[i], layerName);

            if (found !== null) {
                return found;
            }
        }

        return null;
    }

    function searchLayer(layer, layerName) {
        if (layer.name === layerName) {
            return layer;
        }

        if (layer.typename === "LayerSet") {
            for (var i = 0; i < layer.layers.length; i++) {
                var found = searchLayer(layer.layers[i], layerName);

                if (found !== null) {
                    return found;
                }
            }
        }

        return null;
    }

    main();
}