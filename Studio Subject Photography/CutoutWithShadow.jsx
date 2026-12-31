#target photoshop

// Adds to IsolateSubject and ShadowOnlyTransparency; it does not replace them.
// Select the subject your usual way, then run this. You get two new layers:
//   Subject           solid, with the pale rim cleaned
//   Subject Shadow    soft black shadow, clear where the paper was
// The photo layer is hidden, not changed. One undo removes everything.
// With nothing selected, it runs Photoshop's Select Subject first.
//
// With no image open, it asks for a folder instead and saves a transparent PNG of every photo
// in a new Cutouts folder inside it. The photos themselves are not changed.

var SHADOW = "photo";   // "photo" = as strong as in the photo, "strong" = like ShadowOnlyTransparency
var CLEAN_EDGE = 100;   // how much paper colour to take out of the edge and hair, 0 to 100
var PAPER_MARGIN = 3;   // how far below the paper's brightness still counts as paper

var NO_SUBJECT = "Photoshop couldn't find a subject. Select it yourself, then run this again.";
var MISSED = "Some strongly coloured parts weren't selected, so they became shadow.";
var problem = "";
var missed = false;

app.bringToFront();

if (app.documents.length === 0) {
    wholeFolder();
} else if (app.activeDocument.mode !== DocumentMode.RGB) {
    alert("This needs an RGB image (Image > Mode > RGB Color).");
} else {
    app.activeDocument.suspendHistory("Cutout with shadow", "cutoutWithShadow()");
    if (problem) alert("Couldn't make the cutout. " + problem);
    else if (missed) alert(MISSED + " If they belong to the subject, undo, select the whole subject yourself, then run this again.");
}

function wholeFolder() {
    var folder = Folder.selectDialog("Choose a folder of photos on white");
    if (!folder) return;
    var photos = folder.getFiles(function (f) {
        return f instanceof File && !/^\./.test(f.name) && /\.(jpe?g|png|tiff?|psd|webp|heic)$/i.test(f.name);
    });
    if (photos.length === 0) {
        alert("There are no photos in that folder.");
        return;
    }

    // Always a new folder, so nothing from an earlier run is replaced.
    var out = new Folder(folder.fsName + "/Cutouts");
    for (var n = 2; out.exists; n++) out = new Folder(folder.fsName + "/Cutouts " + n);
    if (!out.create()) {
        alert("Couldn't make a Cutouts folder there.");
        return;
    }

    var failed = [];
    var check = [];
    var used = {};
    var dialogs = app.displayDialogs;
    app.displayDialogs = DialogModes.NO;
    for (var i = 0; i < photos.length; i++) {
        var doc = null;
        problem = "";
        try {
            doc = app.open(photos[i]);
            if (doc.mode !== DocumentMode.RGB) doc.changeMode(ChangeMode.RGB);
            doc.flatten();
            doc.selection.deselect();
            cutoutWithShadow();
            if (!problem) {
                var name = decodeURI(photos[i].name).replace(/\.[^.]+$/, "");
                var key = "_" + name.toLowerCase();
                used[key] = (used[key] || 0) + 1;
                if (used[key] > 1) name += "-" + used[key];
                doc.saveAs(new File(out.fsName + "/" + name + "-cutout.png"), new PNGSaveOptions(), true, Extension.LOWERCASE);
                if (missed) check.push(decodeURI(photos[i].name));
            }
        } catch (e) {
            problem = e.message;
        }
        if (doc) doc.close(SaveOptions.DONOTSAVECHANGES);
        if (problem) failed.push(decodeURI(photos[i].name) + ": " + problem);
    }
    app.displayDialogs = dialogs;

    var done = photos.length - failed.length;
    alert(done + " of " + photos.length + " saved in " + out.fsName + (failed.length ? "\n\nNot done:\n" + failed.join("\n") : "") +
        (check.length ? "\n\nWorth checking. " + MISSED + "\n" + check.join("\n") : ""));
}

function cutoutWithShadow() {
    var doc = app.activeDocument;
    var source = findLayer(doc, "Source") || doc.activeLayer;
    var units = app.preferences.rulerUnits;
    var dialogs = app.displayDialogs;
    var shown = [];
    var keep = null;
    var gray = null;
    var i;
    missed = false;

    app.preferences.rulerUnits = Units.PIXELS;
    app.displayDialogs = DialogModes.NO;

    try {
        if (source.isBackgroundLayer) {
            source.isBackgroundLayer = false;
            source.name = "Source";
        }
        source.visible = true;
        doc.activeLayer = source;

        if (!hasSelection(doc)) selectSubject();
        if (!hasSelection(doc)) throw new Error(NO_SUBJECT);
        keep = doc.channels.add();
        doc.selection.store(keep);
        doc.selection.deselect();
        if (keep.histogram[0] === 0) throw new Error(NO_SUBJECT); // all of the picture was selected
        doc.activeChannels = doc.componentChannels;

        // Only the photo may show while its brightness is read.
        for (i = 0; i < doc.layers.length; i++) {
            shown.push([doc.layers[i], doc.layers[i].visible]);
            if (!contains(doc.layers[i], source)) doc.layers[i].visible = false;
        }

        missed = missedColour(doc, source, keep);

        // A grey copy, so the brightness is exact and not bent by Photoshop's grey profile.
        doc.activeLayer = source;
        gray = source.duplicate();
        doc.activeLayer = gray;
        gray.mixChannels([[30, 59, 11, 0]], true);
        var paper = paperLevel(doc.componentChannels[0].histogram);
        if (paper < 200) throw new Error("The background isn't close enough to white for this script.");
        gray.adjustLevels(0, paper - PAPER_MARGIN, SHADOW === "strong" ? 0.78 : 1, 0, 255);

        loadRedAsSelection();
        doc.selection.invert();
        gray.remove();
        gray = null;

        doc.activeLayer = source;
        var shadow = doc.artLayers.add();
        shadow.name = "Subject Shadow";
        doc.selection.fill(black(), ColorBlendMode.NORMAL, 100, false);

        var subject = liftSubject(doc, source, keep);
        subject.name = "Subject";
        subject.move(shadow, ElementPlacement.PLACEBEFORE);

        restore(shown);
        source.visible = false;
        doc.activeLayer = subject;
    } catch (e) {
        if (gray) gray.remove();
        restore(shown);
        problem = e.message;
    } finally {
        if (keep) keep.remove();
        app.preferences.rulerUnits = units;
        app.displayDialogs = dialogs;
    }
}

function restore(shown) {
    for (var i = 0; i < shown.length; i++) shown[i][0].visible = shown[i][1];
}

function black() {
    var c = new SolidColor();
    c.rgb.red = 0;
    c.rgb.green = 0;
    c.rgb.blue = 0;
    return c;
}

// The paper is the most common brightness in the light half of the picture.
function paperLevel(histogram) {
    var best = 128;
    for (var i = 129; i < 256; i++) if (histogram[i] > histogram[best]) best = i;
    return best;
}

function hasSelection(doc) {
    try {
        return doc.selection.bounds.length === 4;
    } catch (e) {
        return false;
    }
}

function selectSubject() {
    var desc = new ActionDescriptor();
    desc.putBoolean(stringIDToTypeID("sampleAllLayers"), false);
    executeAction(stringIDToTypeID("autoCutout"), desc, DialogModes.NO);
}

function loadRedAsSelection() {
    var desc = new ActionDescriptor();
    var selection = new ActionReference();
    selection.putProperty(charIDToTypeID("Chnl"), charIDToTypeID("fsel"));
    desc.putReference(charIDToTypeID("null"), selection);
    var red = new ActionReference();
    red.putEnumerated(charIDToTypeID("Chnl"), charIDToTypeID("Chnl"), charIDToTypeID("Rd  "));
    desc.putReference(charIDToTypeID("T   "), red);
    executeAction(charIDToTypeID("setd"), desc, DialogModes.NO);
}

// Copies the selected subject to its own layer, with the paper colour taken out of soft edges and hair.
// This is Decontaminate Colors from Select and Mask. If it isn't available, Defringe does a simpler job.
function liftSubject(doc, source, keep) {
    if (CLEAN_EDGE > 0) {
        var copy = source.duplicate();
        try {
            doc.activeLayer = copy;
            doc.selection.load(keep, SelectionType.REPLACE);
            decontaminate(CLEAN_EDGE);
            var clean = doc.activeLayer;
            if (clean.id === copy.id) throw new Error("no new layer");
            if (hasMask()) applyMask();
            copy.remove();
            doc.selection.deselect();
            return clean;
        } catch (e) {
            if (doc.activeLayer.id !== copy.id && doc.activeLayer.id !== source.id) doc.activeLayer.remove();
            copy.remove();
        }
    }
    doc.activeLayer = source;
    doc.selection.load(keep, SelectionType.REPLACE);
    executeAction(charIDToTypeID("CpTL"), undefined, DialogModes.NO);
    doc.selection.deselect();
    if (CLEAN_EDGE > 0) defringe(2);
    return doc.activeLayer;
}

function decontaminate(amount) {
    var id = stringIDToTypeID;
    var desc = new ActionDescriptor();
    desc.putUnitDouble(id("refineEdgeBorderRadius"), id("pixelsUnit"), 0);
    desc.putUnitDouble(id("refineEdgeBorderContrast"), id("percentUnit"), 0);
    desc.putInteger(id("refineEdgeSmooth"), 0);
    desc.putUnitDouble(id("refineEdgeFeatherRadius"), id("pixelsUnit"), 0);
    desc.putUnitDouble(id("refineEdgeChoke"), id("percentUnit"), 0);
    desc.putBoolean(id("refineEdgeAutoRadius"), false);
    desc.putBoolean(id("refineEdgeDecontaminate"), true);
    desc.putUnitDouble(id("refineEdgeDeconAmount"), id("percentUnit"), amount);
    desc.putEnumerated(id("refineEdgeOutput"), id("refineEdgeOutput"), id("refineEdgeOutputNewLayer"));
    executeAction(id("refineSelectionEdge"), desc, DialogModes.NO);
}

function hasMask() {
    var ref = new ActionReference();
    ref.putEnumerated(stringIDToTypeID("layer"), stringIDToTypeID("ordinal"), stringIDToTypeID("targetEnum"));
    return executeActionGet(ref).getBoolean(stringIDToTypeID("hasUserMask"));
}

function applyMask() {
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putEnumerated(stringIDToTypeID("channel"), stringIDToTypeID("channel"), stringIDToTypeID("mask"));
    desc.putReference(stringIDToTypeID("null"), ref);
    desc.putBoolean(stringIDToTypeID("apply"), true);
    executeAction(stringIDToTypeID("delete"), desc, DialogModes.NO);
}

// True when strong colour lies outside the subject. Shadows are close to grey, so it is probably a part that was missed.
function missedColour(doc, source, keep) {
    var colour = null;
    var grey = null;
    try {
        doc.activeLayer = source;
        colour = source.duplicate();
        grey = colour.duplicate();
        grey.move(colour, ElementPlacement.PLACEBEFORE);
        doc.activeLayer = grey;
        grey.desaturate();
        grey.blendMode = BlendMode.DIFFERENCE;

        doc.selection.load(keep, SelectionType.REPLACE);
        doc.selection.expand(new UnitValue(3, "px"));
        doc.selection.invert();
        var count = 0;
        for (var c = 0; c < 3; c++) {
            var histogram = doc.componentChannels[c].histogram;
            for (var level = 41; level < 256; level++) count += histogram[level];
        }
        // A strongly coloured pixel stands out in at least two of the three channels.
        return count / 2 > doc.width.as("px") * doc.height.as("px") * 0.0035;
    } catch (e) {
        return false; // nothing outside the subject to look at
    } finally {
        if (grey) grey.remove();
        if (colour) colour.remove();
        doc.selection.deselect();
    }
}

function defringe(width) {
    var desc = new ActionDescriptor();
    desc.putUnitDouble(charIDToTypeID("Wdth"), charIDToTypeID("#Pxl"), width);
    executeAction(charIDToTypeID("Dfrg"), desc, DialogModes.NO);
}

function findLayer(parent, name) {
    for (var i = 0; i < parent.layers.length; i++) {
        var layer = parent.layers[i];
        if (layer.name === name && layer.typename === "ArtLayer") return layer;
        if (layer.typename === "LayerSet") {
            var inside = findLayer(layer, name);
            if (inside) return inside;
        }
    }
    return null;
}

function contains(layer, target) {
    for (var item = target; item && item.typename !== "Document"; item = item.parent) if (item === layer || item.id === layer.id) return true;
    return false;
}
