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
var BACKDROP = "any";   // "any" = grey, coloured or unevenly lit backdrops too, "white" = plain white only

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
    var folder = Folder.selectDialog("Choose a folder of photos on a plain backdrop");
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
    var margin = PAPER_MARGIN;
    var strong = 40; // how far from grey counts as strong colour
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

        doc.activeLayer = source;
        gray = source.duplicate();
        if (BACKDROP === "any" && !plainWhite(doc)) {
            var backdrop = readBackdrop(doc, keep);
            if (backdrop) {
                gray = divideBy(doc, gray, backdrop);
                strong = 20; // the mixing in divideBy leaves less colour
                margin *= Math.min(4, Math.max(1, 240 / backdrop.light)); // a dark backdrop has more noise
            }
        }

        missed = missedColour(doc, gray, keep, strong);

        // The copy becomes grey, so the brightness is exact and not bent by Photoshop's grey profile.
        doc.activeLayer = gray;
        gray.mixChannels([[30, 59, 11, 0]], true);
        var paper = paperLevel(doc.componentChannels[0].histogram);
        if (paper < 200) throw new Error("The background isn't close enough to white for this script.");
        gray.adjustLevels(0, paper - Math.round(margin), SHADOW === "strong" ? 0.78 : 1, 0, 255);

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

// Works out how the backdrop would look with nothing on it: a smooth surface through the parts that are
// neither subject nor shadow. Returns null if there is too little backdrop to tell.
function readBackdrop(doc, keep) {
    var size = 48;
    var small = doc.duplicate("Backdrop", true);
    var pixels;
    try {
        var scale = size / Math.max(small.width.as("px"), small.height.as("px"));
        var w = Math.max(6, Math.round(small.width.as("px") * scale));
        var h = Math.max(6, Math.round(small.height.as("px") * scale));
        small.resizeImage(new UnitValue(w, "px"), new UnitValue(h, "px"), 72, ResampleMethod.BICUBICSMOOTHER);
        if (small.bitsPerChannel !== BitsPerChannelType.EIGHT) small.bitsPerChannel = BitsPerChannelType.EIGHT;
        for (var c = small.channels.length - 1; c > 2; c--) if (small.channels[c].name !== keep.name) small.channels[c].remove();
        pixels = readPixels(small, w, h);
    } finally {
        small.close(SaveOptions.DONOTSAVECHANGES);
        app.activeDocument = doc;
    }

    if (!pixels) return null;

    var points = [];
    var i, x, y;
    for (y = 0; y < h; y++) {
        for (x = 0; x < w; x++) {
            i = y * w + x;
            if (nearSubject(pixels, x, y, w, h)) continue;
            var p = pixels[i];
            points.push({ terms: terms(x, y, w, h), rgb: p, light: 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2], off: 0 });
        }
    }
    if (points.length < w * h * 0.05) return null;

    // Start from the brighter part, then keep leaving out what is clearly darker than the surface.
    var byLight = points.slice(0).sort(function (a, b) { return a.light - b.light; });
    var used = byLight.slice(Math.floor(byLight.length * 0.4));
    var uneven = 0;
    var light = function (point) { return point.light; };
    for (var round = 0; round < 20; round++) {
        var surface = fit(used, light);
        var spread = [];
        for (i = 0; i < points.length; i++) points[i].off = points[i].light / Math.max(1, at(surface, points[i].terms)) - 1;
        for (i = 0; i < used.length; i++) spread.push(Math.abs(used[i].off));
        spread.sort(function (a, b) { return a - b; });
        uneven = 1.48 * spread[Math.floor(spread.length / 2)];
        var limit = 2 * Math.max(0.008, uneven);
        var next = [];
        for (i = 0; i < points.length; i++) if (points[i].off > -limit && points[i].off < 2 * limit) next.push(points[i]);
        if (next.length < points.length * 0.12) break;
        var same = next.length === used.length;
        used = next;
        if (same) break;
    }

    if (uneven > 0.1) throw new Error("The background is too busy. This needs a plain backdrop.");

    var colours = [];
    for (c = 0; c < 3; c++) colours.push(fit(used, function (point) { return point.rgb[c]; }));
    // A strong backdrop colour has almost nothing in one of the channels, and dividing by that would only
    // magnify noise. So each channel gets a share of the others first, most from those the backdrop is made of.
    var parts = [0, 0, 0];
    for (i = 0; i < used.length; i++) for (c = 0; c < 3; c++) parts[c] += used[i].rgb[c];
    var sum = Math.max(1, parts[0] + parts[1] + parts[2]);
    var mix = [];
    for (i = 0; i < 3; i++) {
        mix.push([0, 0, 0, 0]);
        for (c = 0; c < 3; c++) mix[i][c] = 60 * parts[c] / sum + (c === i ? 40 : 0);
    }

    var empty = [];
    var total = 0;
    for (y = -1; y <= h; y++) { // one extra cell all round, so the edges stay exact when it is enlarged
        for (x = -1; x <= w; x++) {
            var t = terms(x, y, w, h);
            var colour = [];
            for (c = 0; c < 3; c++) colour.push(Math.min(255, Math.max(0, at(colours[c], t))));
            total += 0.3 * colour[0] + 0.59 * colour[1] + 0.11 * colour[2];
            var mixed = [];
            for (c = 0; c < 3; c++) mixed.push(Math.max(1, Math.round((mix[c][0] * colour[0] + mix[c][1] * colour[1] + mix[c][2] * colour[2]) / 100)));
            empty.push(mixed);
        }
    }
    if (total / empty.length < 25) throw new Error("The backdrop is too dark to show a shadow.");
    return { pixels: empty, width: w + 2, height: h + 2, light: total / empty.length, mix: mix };
}

// Divides the layer by the empty backdrop. The backdrop becomes white; the shadow keeps its strength.
function divideBy(doc, layer, backdrop) {
    var file = tempFile("bmp");
    var plate = null;
    try {
        writePixels(file, backdrop.pixels, backdrop.width, backdrop.height);
        plate = app.open(file);
        if (doc.colorProfileType === ColorProfile.NONE) plate.colorProfileType = ColorProfile.NONE;
        else {
            try {
                plate.colorProfileName = doc.colorProfileName;
            } catch (e) {} // a camera's own profile can't be chosen by name; the paper level evens out the difference
        }
        if (plate.bitsPerChannel !== doc.bitsPerChannel) plate.bitsPerChannel = doc.bitsPerChannel;
        var wide = doc.width.as("px");
        var high = doc.height.as("px");
        plate.resizeImage(new UnitValue(Math.round(wide * backdrop.width / (backdrop.width - 2)), "px"),
            new UnitValue(Math.round(high * backdrop.height / (backdrop.height - 2)), "px"), doc.resolution, ResampleMethod.BICUBICSMOOTHER);
        plate.resizeCanvas(new UnitValue(wide, "px"), new UnitValue(high, "px"), AnchorPosition.MIDDLECENTER);
        plate.activeLayer.duplicate(doc, ElementPlacement.PLACEATBEGINNING);
    } finally {
        if (plate) plate.close(SaveOptions.DONOTSAVECHANGES);
        file.remove();
        app.activeDocument = doc;
    }
    var over = doc.layers[0];
    doc.activeLayer = layer;
    layer.mixChannels(backdrop.mix, false);
    over.move(layer, ElementPlacement.PLACEBEFORE);
    over.blendMode = BlendMode.DIVIDE;
    doc.activeLayer = over;
    return over.merge();
}

// True when the edges of the picture are all the same near-white. Then nothing needs evening out.
function plainWhite(doc) {
    var w = doc.width.as("px");
    var h = doc.height.as("px");
    var band = Math.max(2, Math.round(Math.min(w, h) * 0.03));
    var paper = paperLevel(doc.componentChannels[1].histogram);
    doc.selection.selectAll();
    doc.selection.select([[band, band], [w - band, band], [w - band, h - band], [band, h - band]], SelectionType.DIMINISH);
    var plain = paper >= 225;
    for (var c = 0; c < 3 && plain; c++) {
        var histogram = doc.componentChannels[c].histogram;
        var level = paperLevel(histogram);
        var all = 0;
        var close = 0;
        for (var i = 0; i < 256; i++) {
            all += histogram[i];
            if (i >= paper - 8) close += histogram[i];
        }
        plain = Math.abs(level - paper) <= 6 && close > all * 0.98;
    }
    doc.selection.deselect();
    return plain;
}

function nearSubject(pixels, x, y, w, h) {
    for (var j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) {
        for (var i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) if (pixels[j * w + i][3] > 8) return true;
    }
    return false;
}

function terms(x, y, w, h) {
    x = (x + 0.5) / w * 2 - 1;
    y = (y + 0.5) / h * 2 - 1;
    return [1, x, y, x * x, x * y, y * y];
}

function at(surface, t) {
    var sum = 0;
    for (var i = 0; i < 6; i++) sum += surface[i] * t[i];
    return sum;
}

// Least squares: the smooth surface closest to all the points.
function fit(points, value) {
    var m = [];
    var i, j, k;
    for (i = 0; i < 6; i++) m.push([0, 0, 0, 0, 0, 0, 0]);
    for (k = 0; k < points.length; k++) {
        var t = points[k].terms;
        var v = value(points[k]);
        for (i = 0; i < 6; i++) {
            for (j = 0; j < 6; j++) m[i][j] += t[i] * t[j];
            m[i][6] += t[i] * v;
        }
    }
    for (i = 0; i < 6; i++) {
        m[i][i] += 0.000001 * points.length;
        for (k = 0; k < 6; k++) {
            if (k === i) continue;
            var f = m[k][i] / m[i][i];
            for (j = i; j < 7; j++) m[k][j] -= f * m[i][j];
        }
    }
    var out = [];
    for (i = 0; i < 6; i++) out.push(m[i][6] / m[i][i]);
    return out;
}

// Scripts can't read or write pixels directly, so tiny pictures go through a temporary file.
function tempFile(type) {
    return new File(Folder.temp.fsName + "/cutout-backdrop-" + new Date().getTime() + "." + type);
}

// Red, green, blue and the subject mask of each pixel.
function readPixels(doc, w, h) {
    var file = tempFile("raw");
    var options = new RawSaveOptions();
    options.alphaChannels = true;
    doc.saveAs(file, options, true, Extension.LOWERCASE);
    file.encoding = "BINARY";
    file.open("r");
    var data = file.read();
    file.close();
    file.remove();
    if (data.length !== w * h * 4) return null; // other channels in the photo; leave the backdrop as it is
    var pixels = [];
    for (var i = 0; i < data.length; i += 4) {
        pixels.push([data.charCodeAt(i), data.charCodeAt(i + 1), data.charCodeAt(i + 2), data.charCodeAt(i + 3)]);
    }
    return pixels;
}

function writePixels(file, pixels, w, h) {
    var row = Math.ceil(w * 3 / 4) * 4;
    var number = function (n) { return String.fromCharCode(n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255); };
    var data = ["BM" + number(54 + row * h) + number(0) + number(54) + number(40) + number(w) + number(h) +
        String.fromCharCode(1, 0, 24, 0) + number(0) + number(row * h) + number(2835) + number(2835) + number(0) + number(0)];
    for (var y = h - 1; y >= 0; y--) {
        for (var x = 0; x < w; x++) {
            var p = pixels[y * w + x];
            data.push(String.fromCharCode(p[2], p[1], p[0]));
        }
        for (var pad = w * 3; pad < row; pad++) data.push(String.fromCharCode(0));
    }
    file.encoding = "BINARY";
    file.open("w");
    file.write(data.join(""));
    file.close();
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
function missedColour(doc, source, keep, strong) {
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
            for (var level = strong + 1; level < 256; level++) count += histogram[level];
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
