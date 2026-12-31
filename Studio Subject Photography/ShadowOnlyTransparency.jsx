#target photoshop

app.bringToFront();

if (app.documents.length === 0) {
    alert("Open an image first.");
} else {
    var doc = app.activeDocument;

    function makeTransparentShadow() {
        var sourceLayer = doc.activeLayer;

        if (sourceLayer.isBackgroundLayer) {
            sourceLayer.isBackgroundLayer = false;
            sourceLayer.name = "Source";
        }

        loadCompositeAsSelection();
        invertSelection();

        var shadowLayer = doc.artLayers.add();
        shadowLayer.name = "Transparent Shadow";
        doc.activeLayer = shadowLayer;

        var black = new SolidColor();
        black.rgb.red = 0;
        black.rgb.green = 0;
        black.rgb.blue = 0;

        doc.selection.fill(black, ColorBlendMode.NORMAL, 100, false);
        doc.selection.deselect();

        sourceLayer.visible = false;
        doc.activeLayer = shadowLayer;
    }

    function loadCompositeAsSelection() {
        var desc = new ActionDescriptor();

        var refSelection = new ActionReference();
        refSelection.putProperty(charIDToTypeID("Chnl"), charIDToTypeID("fsel"));
        desc.putReference(charIDToTypeID("null"), refSelection);

        var refComposite = new ActionReference();
        refComposite.putEnumerated(
            charIDToTypeID("Chnl"),
            charIDToTypeID("Chnl"),
            charIDToTypeID("RGB ")
        );
        desc.putReference(charIDToTypeID("T   "), refComposite);

        executeAction(charIDToTypeID("setd"), desc, DialogModes.NO);
    }

    function invertSelection() {
        executeAction(charIDToTypeID("Invs"), undefined, DialogModes.NO);
    }

    makeTransparentShadow();

    alert("Done. A transparent shadow layer has been created.");
}