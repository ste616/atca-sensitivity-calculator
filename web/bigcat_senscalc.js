// Global variables all go into an object.
var pageGlobals = {};

// START FREQUENCY CALCULATOR CODE

// Get our canvas object.
pageGlobals.band_canvas = document.getElementById("rfresultsCanvas");
pageGlobals.canvas_container = document.getElementById("stepResultsCanvasContainer");
pageGlobals.band_ctx = null;
if (pageGlobals.band_canvas != null) {
    pageGlobals.band_canvas.width = pageGlobals.canvas_container.clientWidth;
    pageGlobals.band_ctx = pageGlobals.band_canvas.getContext("2d");
    // Calculate the scaling factor of MHz to pixels.
    pageGlobals.band_canvas_width_pix = pageGlobals.band_canvas.width;
    pageGlobals.band_canvas_height_pix = pageGlobals.band_canvas.height;
    pageGlobals.usable_canvaswidth_pix = pageGlobals.band_canvas_width_pix * 0.8;
    pageGlobals.usable_canvas_left_pix = (pageGlobals.band_canvas_width_pix -
					  pageGlobals.usable_canvaswidth_pix) / 2;
    pageGlobals.maxbandwidth_mhz = 30000.0; // We have 30 GHz of bandwidth in the 3mm band.
    pageGlobals.bwscaling = pageGlobals.usable_canvaswidth_pix /
	pageGlobals.maxbandwidth_mhz;
}

// The height of a band.
const bandheight_pix = 60;
const bandText_offset_pix = 12;

const levelNames = [ "Digitised Bands" ];
const band_colours = [ "black", "red", "blue", "orange" ];

// The extra amount of bandwidth on the edges.
const extrabw_mhz = 100.0;

// The sky frequency range.
pageGlobals.skyfreq_low_mhz = 0;
pageGlobals.skyfreq_high_mhz = 0;

// A check for the calculate button.
pageGlobals.currentlyCalculating = {};

// The band keys.
const bandKeys = [ "16cm", "4cm", "15mm", "7mm", "3mm" ];

// The BIGCAT RF bandpass filter frequencies per band.
const bandpassFilters_mhz = [ [ 4128, 6848 ], [ 6048, 8768 ],
			      [ 7648, 10368 ], [ 9568, 12288 ] ];
const offset0_freq_mhz = [ 8160, 10080, 11680, 13600 ];
const nativeCentreFreq_mhz = (bandpassFilters_mhz[0][0] + bandpassFilters_mhz[3][1]) / 2;
const bandpass_hbw_mhz = (bandpassFilters_mhz[3][1] - bandpassFilters_mhz[0][0]) / 2;
const ifCentre_band_freq = bandpassFilters_mhz[0][0] + bandpass_hbw_mhz;
const digBandwidth_mhz = 1920;

// The current frequency solution parameters.
pageGlobals.firstLO_mhz = 0;
pageGlobals.loMultiplier = 1;
const firstLO_range = {
    '16cm': [ 12540, 12870 ], '4cm': [ 0, 0 ],
    '15mm': [ 13350, 15200 ], '7mm': [ 12100, 15200 ],
    '3mm': [ 11600, 13200 ]
};
const loMultiplier = {
    '16cm': 1, '4cm': 1, '15mm': 2, '7mm': 3, '3mm': 8
};
const mixingBandwidth_mhz = {
    '16cm': 2500, '4cm': 8160, '15mm': 8160, '7mm': 8160, '3mm': 8160
};
pageGlobals.ifCentre_sky_mhz = 0;
pageGlobals.bandCentre_sky_mhz = [ 0, 0, 0, 0 ];
pageGlobals.ifCentre_band_freq_16cm = 0;
pageGlobals.digCentre_band_mhz = [ 0, 0, 0, 0 ];
pageGlobals.digCentre_sky_mhz = [ 0, 0, 0, 0 ];
pageGlobals.digOffset_setting_mhz = [ 0, 0, 320, 320 ];
pageGlobals.currentActiveBand = "4cm";
pageGlobals.customSelected = false;

pageGlobals.sideband = 1;

// Specifications of the digitised band offsets standard offerings.
const digOffset_standards = {
    'low': [ 0, 0, 320, 320 ], 'midlow': [ 160, 160, 480, 480 ],
    'midhigh': [ 320, 320, 640, 640 ], 'high': [ 480, 480, 800, 800 ],
    'spread': [ 0, 160, 640, 800 ], 'high16': [ -1, -1, -1, 0 ],
    'low16': [ -1, -1, -1, 160 ], 'custom': [ 0, 0, 0, 0 ]
};
const digOffset_standard_bandOffsets_mhz = {
    'low': -240, 'midlow': -80, 'midhigh': 80, 'high': 240, 'spread': 0
};
const standardPriority_lsb = [ "midlow", "midhigh", "high", "low", "spread" ];
const standardPriority_usb = [ "midlow", "low", "midhigh", "high", "spread" ];
pageGlobals.selectedStandard = "midlow";

const bandSkyFreqs_mhz = {
    '16cm': [ 900, 3400 ], '4cm': [ 4128, 12288 ],
    '15mm': [ 15000, 26272 ], '7mm': [ 30000, 50000 ],
    '3mm': [ 80512, 110000 ]
};

function levelFrequencies() {
    return [ bandpassFilters_mhz[0][0] - 500, bandpassFilters_mhz[3][1] + 500 ];
}

function isStandard() {
    // We check if the current set of offsets corresponds to an offset standard, and
    // light up the button if it does.
    var matchFound = false;
    Object.keys(digOffset_standards).forEach((standard) => {
	if (standard == "custom") {
	    return;
	}
	var match = true;
	for (var i = 0; i < 4; i++) {
	    if (digOffset_standards[standard][i] != pageGlobals.digOffset_setting_mhz[i]) {
		match = false;
		break;
	    }
	}
	if ((match == true) && (pageGlobals.customSelected == false)) {
	    matchFound = true;
	    document.getElementsByName("offset_" + standard)[0].classList.add("active");
	    pageGlobals.selectedStandard = standard;
	} else {
	    document.getElementsByName("offset_" + standard)[0].classList.remove("active");
	}	    
    });

    if ((matchFound == false) || (pageGlobals.customSelected == true)) {
	// This is a custom offset.
	document.getElementsByName("offset_custom")[0].classList.add("active");
	pageGlobals.selectedStandard = "custom";
    } else {
	document.getElementsByName("offset_custom")[0].classList.remove("active");
    }

    // Copy the offsets into the boxes.
    for (var i = 0; i < 4; i++) {
	document.getElementById("offset_custom_band" + (i + 1)).value =
	    "" + pageGlobals.digOffset_setting_mhz[i];	
    }
}

function nativeOffsetsCentreFreq_mhz(offsets) {
    // Given a list of offsets, return the native centre frequency of the digitised band,
    // and the total digitised bandwidth, in MHz.
    var i, minFreq = -1, maxFreq = -1;
    for (i = 0; i < 4; i++) {
	if (offsets[i] < 0) {
	    continue;
	}
	var fmin = bandpassFilters_mhz[i][0] + offsets[i];
	var fmax = fmin + 1920;
	if ((minFreq < 0) || (fmin < minFreq)) {
	    minFreq = fmin;
	}
	if ((maxFreq < 0) || (fmax > maxFreq)) {
	    maxFreq = fmax;
	}
    }
    return [ ((minFreq + maxFreq) / 2), (maxFreq - minFreq) ];
}

function calculateDigitisedFrequency(targetFrequency, freqChanged) {
    // Given a digitised band centre frequency, figure out if it is possible,
    // and the settings required to make it happen.
    var calculatedFrequency = 0;
    var calculatedBandFreq = 0;
    var errorMessage = "";
    var digOffset_list = null;
    var loFrequency = 0;
    var selectedBand = "";
    var offsetSolution = [];
    var solutionFound = false;
    
    if ((targetFrequency >= bandSkyFreqs_mhz['16cm'][0]) &&
	(targetFrequency <= bandSkyFreqs_mhz['16cm'][1])) {
	// The band centre frequency is always the same for 16cm.
	selectedBand = "16cm";
	calculatedBandFreq = (bandSkyFreqs_mhz['16cm'][0] + bandSkyFreqs_mhz['16cm'][1]) / 2;
	if (targetFrequency > 2342) {
	    calculatedFrequency = 2342;
	    errorMessage = "Digitised band centre " + targetFrequency + " is not available " +
		"due to LO tuning restrictions, setting to " + calculatedFrequency + " MHz.";
	} else if (targetFrequency < 1852) {
	    calculatedFrequency = 1852;
	    errorMessage = "Digitised band centre " + targetFrequency + " is not available " +
		"due to LO tuning restrictions, setting to " + calculatedFrequency + " MHz.";
	} else {
	    calculatedFrequency = targetFrequency;
	}
	// Now try to work out a usable LO from this.
	var solutionStandard = 0;
	var standardPriority = [ "high16", "low16" ];
	/*if (pageGlobals.selectedStandard == "custom") {
	    standardPriority.unshift("custom");
	}*/
	//var nativeCurrent = nativeOffsetsCentreFreq_mhz(digOffset_setting_mhz['16cm']);
	//offsetSolution = digOffset_setting_mhz['16cm'].slice();
	//var loCurrent = nativeCurrent[0] + calculatedFrequency;
	solutionFound = false;
	var switchMade = false;
	while ((solutionFound == false) && (solutionStandard < standardPriority.length)) {
	    var nativeCurrent =
		nativeOffsetsCentreFreq_mhz(digOffset_standards[standardPriority[solutionStandard]]);
	    var loCurrent = nativeCurrent[0] + calculatedFrequency;
	    if ((loCurrent >= firstLO_range['16cm'][0]) &&
		(loCurrent <= firstLO_range['16cm'][1])) {
		solutionFound = true;
		break;
	    }
	    solutionStandard++;
	}
	if (solutionFound == true) {
	    loFrequency = loCurrent;
	    offsetSolution = digOffset_standards[standardPriority[solutionStandard]].slice();
	    //digOffset_setting_mhz['16cm'] = offsetSolution.slice();
	} else {
	    errorMessage = "Could not find solution for digitised band frequency " +
		calculatedFrequency + " MHz.";
	}
    } else if ((targetFrequency >= bandSkyFreqs_mhz['4cm'][0]) &&
	       (targetFrequency <= bandSkyFreqs_mhz['4cm'][1])) {
	// The band centre frequency is always the same for 4cm.
	selectedBand = "4cm";
	calculatedBandFreq = nativeCentreFreq_mhz;
	solutionFound = true;
	if (freqChanged == false) {
	    // We've been called when the offsets have been changed, so we just
	    // compute what the centre frequency must be.
	    calculatedFrequency = nativeOffsetsCentreFreq_mhz(pageGlobals.digOffset_setting_mhz)[0];
	    offsetSolution = pageGlobals.digOffset_setting_mhz.slice();
	} else {
	    // Find the closest matching centre frequency from the standard options.
	    var mindiff = -1;
	    var minstandard = "";
	    Object.keys(digOffset_standards).forEach((standard) => {
		if (standardPriority_usb.includes(standard) == false) {
		    return;
		}
		var freqstandard = nativeOffsetsCentreFreq_mhz(digOffset_standards[standard]);
		var freqdiff = Math.abs(freqstandard[0] - targetFrequency);
		if ((mindiff < 0) || (freqdiff < mindiff)) {
		    mindiff = freqdiff;
		    minstandard = standard;
		}
	    });
	    calculatedFrequency = nativeOffsetsCentreFreq_mhz(digOffset_standards[minstandard])[0];
	    offsetSolution = digOffset_standards[minstandard].slice();
	    if (mindiff != 0) {
		errorMessage = "Found closest matching digitised band centre frequency " +
		    "to " + targetFrequency + " = " + calculatedFrequency + " MHz.";
	    }
	}
    } else if ((targetFrequency >= bandSkyFreqs_mhz['15mm'][0]) &&
	       (targetFrequency <= bandSkyFreqs_mhz['15mm'][1])) {
	selectedBand = "15mm";
	if (targetFrequency < (19080 - 240)) {
	    errorMessage = "Digitised band centre " + targetFrequency + " is not available " +
		"due to band restrictions, setting to " + (19080 - 240) + " MHz.";
	    targetFrequency = 19080 - 240;
	} else if (targetFrequency > (22912 + 240)) {
	    errorMessage = "Digitised band centre " + targetFrequency + " is not available " +
		"due to band restrictions, setting to " + (22192 + 240) + " MHz.";
	    targetFrequency = 22192 + 240;
	}
	// We always try to match the digitised frequency to the selected standard,
	// unless that's impossible.
	var solutionFound = false, solutionStandard = 0;
	var standardPriority = [...standardPriority_lsb];
	standardPriority.unshift(pageGlobals.selectedStandard);
	//console.log(standardPriority);
	while ((solutionFound == false) && (solutionStandard < standardPriority.length)) {
	    // We try to get a usable band centre frequency.
	    calculatedBandFreq = targetFrequency +
		digOffset_standard_bandOffsets_mhz[standardPriority[solutionStandard]];
	    checkres = calculateBandFrequency(calculatedBandFreq);
	    //console.log("checked offset " + standardPriority[solutionStandard]);
	    //console.log(checkres);
	    if (checkres['errorMessage'] == "") {
		// This should work fine.
		solutionFound = true;
		calculatedBandFrequency = checkres['calculatedFrequency'];
		calculatedFrequency = targetFrequency;
		loFrequency = checkres['loFrequency'];
		offsetSolution = digOffset_standards[standardPriority[solutionStandard]].slice();
	    }
	    solutionStandard++;
	}
	if (solutionFound == false) {
	    errorMessage = "Digitised band centre " + targetFrequency + " is not available " +
		"due to LO tuning restrictions.";
	}
    } else if ((targetFrequency >= bandSkyFreqs_mhz['7mm'][0]) &&
	       (targetFrequency <= bandSkyFreqs_mhz['7mm'][1])) {
	selectedBand = '7mm';
	var sidebandRequired = 1;
	if (targetFrequency < (34080 - 240)) {
	    errorMessage = "Digitised band centre " + targetFrequency + "is not available " +
		"due to band restrictions, setting to " + (34080 - 240) + " MHz.";
	    targetFrequency = 34080 - 240;
	    sidebandRequired = -1;
	} else if (targetFrequency > (45918 + 240)) {
	    errorMessage = "Digitised band centre " + targetFrequency + "is not available " +
		"due to band restrictions, setting to " + (45918 + 240) + " MHz.";
	    targetFrequency = 45918 + 240;
	    sidebandRequired = 1;
	} else if ((targetFrequency > (37392 + 240)) &&
		   (targetFrequency < (44508 - 240))) {
	    var ntarget = 0;
	    if (sideband[selectedBand] == 1) {
		ntarget = 37392 + 240;
		sidebandRequired = -1;
	    } else {
		ntarget = 44508 - 240;
		sidebandRequired = 1;
	    }
	    errorMessage = "Digitised band centre " + targetFrequency + " would result " +
		"in a band straddling the LO frequency; setting to " + ntarget + " MHz.";
	    targetFrequency = ntarget;
	} else if (targetFrequency <= (37292 + 240)) {
	    sidebandRequired = -1;
	} else if (targetFrequency >= (44508 - 240)) {
	    sidebandRequired = 1;
	}
	// We always try to match the digitised frequency to the selected standard,
	// unless that's impossible.
	var solutionFound = false, solutionStandard = 0;
	var standardPriority = [...standardPriority_lsb];
	if (sidebandRequired == 1) {
	    standardPriority = [...standardPriority_usb];
	}
	standardPriority.unshift(pageGlobals.selectedStandard);
	while ((solutionFound == false) && (solutionStandard < standardPriority.length)) {
	    // We try to get a usable band centre frequency.
	    calculatedBandFreq = targetFrequency - sidebandRequired *
		digOffset_standard_bandOffsets_mhz[standardPriority[solutionStandard]];
	    // Round to an appropriate multiple of 3.
	    var n3 = calculatedBandFreq / 3;
	    if (sidebandRequired == 1) {
		calculatedBandFreq = Math.floor(n3) * 3;
	    } else {
		calculatedBandFreq = Math.ceil(n3) * 3;
	    }
	    if (n3 != (calculatedBandFreq / 3)) {
		errorMessage = "Digitised band centre " + targetFrequency + " is not compatible with a x3 " +
		    "LO frequency, rounding.";
	    }
	    checkres = calculateBandFrequency(calculatedBandFreq);
	    if (checkres['errorMessage'] == "") {
		// This should work fine.
		solutionFound = true;
		calculatedBandFrequency = checkres['calculatedFrequency'];
		calculatedFrequency = targetFrequency;
		loFrequency = checkres['loFrequency'];
		offsetSolution = digOffset_standards[standardPriority[solutionStandard]].slice();
	    }
	    solutionStandard++;
	}
	if (solutionFound == false) {
	    errorMessage = "Digitised band centre " + targetFrequency + " is not available " +
		"due to LO tuning restrictions.";
	}
    } else if ((targetFrequency >= bandSkyFreqs_mhz['3mm'][0]) &&
	       (targetFrequency <= bandSkyFreqs_mhz['3mm'][1])) {
	selectedBand = '3mm';
	var sidebandRequired = 1;
	if (targetFrequency < (84592 - 240)) {
	    errorMessage = "Digitised band centre " + targetFrequency + "is not available " +
		"due to band restrictions, setting to " + (84592 - 240) + " MHz.";
	    targetFrequency = 84592 - 240;
	    sidebandRequired = -1;
	} else if (targetFrequency > (105920 + 240)) {
	    errorMessage = "Digitised band centre " + targetFrequency + "is not available " +
		"due to band restrictions, setting to " + (105920 + 240) + " MHz.";
	    targetFrequency = 105920 + 240;
	    sidebandRequired = 1;
	} else if ((targetFrequency > (97392 + 240)) &&
		   (targetFrequency < (101008 - 240))) {
	    var ntarget = 0;
	    if (sideband[selectedBand] == 1) {
		ntarget = 97392 + 240;
		sidebandRequired = -1;
	    } else {
		ntarget = 101008 - 240;
		sidebandRequired = 1;
	    }
	    errorMessage = "Digitised band centre " + targetFrequency + " would result " +
		"in a band straddling the LSB/USB switch; setting to " + ntarget + " MHz.";
	    targetFrequency = ntarget;
	} else if (targetFrequency <= (97392 + 240)) {
	    sidebandRequired = -1;
	} else if (targetFrequency >= (101008 - 240)) {
	    sidebandRequired = 1;
	}
	// We always try to match the digitised frequency to the selected standard,
	// unless that's impossible.
	var solutionFound = false, solutionStandard = 0;
	var standardPriority = [...standardPriority_lsb];
	if (sidebandRequired == 1) {
	    standardPriority = [...standardPriority_usb];
	}
	while ((solutionFound == false) && (solutionStandard < standardPriority.length)) {
	    // We try to get a usable band centre frequency.
	    calculatedBandFreq = targetFrequency - sidebandRequired *
		digOffset_standard_bandOffsets_mhz[standardPriority[solutionStandard]];
	    checkres = calculateBandFrequency(calculatedBandFreq);
	    if (checkres['errorMessage'] == "") {
		// This should work fine.
		solutionFound = true;
		calculatedBandFrequency = checkres['calculatedFrequency'];
		calculatedFrequency = targetFrequency;
		loFrequency = checkres['loFrequency'];
		offsetSolution = digOffset_standards[standardPriority[solutionStandard]].slice();
	    }
	    solutionStandard++;
	}
	if (solutionFound == false) {
	    errorMessage = "Digitised band centre " + targetFrequency + " is not available " +
		"due to LO tuning restrictions.";
	}
	
    } else {
	errorMessage = "Frequency " + targetFrequency + " MHz is outside of any supported band.";
	calculatedBandFreq = ifCentre_sky_mhz;
    }

    return { 'calculatedBandFreq': calculatedBandFreq, 'calculatedFrequency': calculatedFrequency,
	     'errorMessage': errorMessage, 'selectedBand': selectedBand, 'solutionFound': solutionFound,
	     'loFrequency': loFrequency, 'offsetSolution': offsetSolution.slice() };


}

const digitisedBandFreqInput = document.getElementById("digitisedBandCentreFreq");

function calculateBandFrequency(targetFrequency) {
    // Given a band centre frequency, figure out if it is possible and the
    // LO required to make it happen.
    var calculatedFrequency = 0;
    var selectedBand = "";
    var errorMessage = "";
    var sideband = 1;
    var loFrequency = 0;
    
    if ((targetFrequency >= bandSkyFreqs_mhz['16cm'][0]) &&
	(targetFrequency <= bandSkyFreqs_mhz['16cm'][1])) {
	selectedBand = "16cm";
	sideband = -1;
	// The 16cm band can only have its normal centre frequency.
	var allowed_cf = (bandSkyFreqs_mhz['16cm'][0] + bandSkyFreqs_mhz['16cm'][1]) / 2;
	if (targetFrequency != allowed_cf) {
	    errorMessage = "16cm always has band centre " +
		"frequency of " + allowed_cf + " MHz, with no effect on LO.";
	    calculatedFrequency = allowed_cf;
	}
    } else if ((targetFrequency >= bandSkyFreqs_mhz['4cm'][0]) &&
	       (targetFrequency <= bandSkyFreqs_mhz['4cm'][1])) {
	selectedBand = "4cm";
	sideband = 1;
	// The 4cm band can only have a centre frequency of 8208 MHz.
	if (targetFrequency != nativeCentreFreq_mhz) {
	    errorMessage = "4cm always has band centre " +
		"frequency of " + nativeCentreFreq_mhz + " MHz, with no LO to set.";
	    calculatedFrequency = nativeCentreFreq_mhz;
	}
    } else if ((targetFrequency >= bandSkyFreqs_mhz['15mm'][0]) &&
	       (targetFrequency <= bandSkyFreqs_mhz['15mm'][1])) {
	selectedBand = "15mm";
	sideband = -1;
	if (targetFrequency < 19080) {
	    // This would mean that the bottom end of the band would be too low.
	    errorMessage = "Band centre " + targetFrequency + " would result " +
		"in low-frequency cutoff, setting to 19080 MHz.";
	    calculatedFrequency = 19080;
	} else if (targetFrequency > 22192) {
	    // This would mean that the top end of the band would be too high.
	    errorMessage = "Band centre " + targetFrequency + " would result " +
		"in high-frequency cutoff, setting to 22192 MHz.";
	    calculatedFrequency = 22192;
	} else {
	    calculatedFrequency = targetFrequency;
	}
	// We can work out the LO from these settings.
	loFrequency = (nativeCentreFreq_mhz + calculatedFrequency) / 2;
    } else if ((targetFrequency >= bandSkyFreqs_mhz['7mm'][0]) &&
	       (targetFrequency <= bandSkyFreqs_mhz['7mm'][1])) {
	selectedBand = "7mm";
	if (targetFrequency < 34080) {
	    errorMessage = "Band centre " + targetFrequency + " would result " +
		"in low-frequency cutoff, setting to 34080 MHz.";
	    calculatedFrequency = 34080;
	} else if (targetFrequency > 45918) {
	    errorMessage = "Band centre " + targetFrequency + " would result " +
		"in high-frequency cutoff, setting to 45918 MHz.";
	    calculatedFrequency = 45918;
	} else if ((targetFrequency > 37392) && (targetFrequency < 44508)) {
	    // The frequency we reset to depends on the selected sideband.
	    if (sideband[selectedBand] == 1) {
		calculatedFrequency = 44508;
	    } else {
		calculatedFrequency = 37392;
	    }
	    errorMessage = "Band centre " + targetFrequency + " would result " +
		"in a band straddling the LO frequency; setting to " +
		calculatedFrequency + " MHz.";
	} else if (Math.round(targetFrequency / 3) != (targetFrequency / 3)) {
	    calculatedFrequency = Math.round(targetFrequency / 3);
	    errorMessage = "Band centre " + targetFrequency + " is not divisible by " +
		"3, and thus cannot be used as a centre frequency; setting to " +
		calculatedFrequency + " MHz.";
	} else {
	    calculatedFrequency = targetFrequency;
	}
	// Work out the sideband and the LO.
	if (calculatedFrequency <= 37392) {
	    sideband = -1;
	    loFrequency = (nativeCentreFreq_mhz + calculatedFrequency) / 3;
	} else if (calculatedFrequency >= 44508) {
	    sideband = 1;
	    loFrequency = (calculatedFrequency - nativeCentreFreq_mhz) / 3;
	}
    } else if ((targetFrequency >= bandSkyFreqs_mhz['3mm'][0]) &&
	       (targetFrequency <= bandSkyFreqs_mhz['3mm'][1])) {
	selectedBand = "3mm";
	if (targetFrequency < 84592) {
	    calculatedFrequency = 84592;
	    errorMessage = "Band centre " + targetFrequency + " would result in " +
		"low-frequency cutoff, setting to " + calculatedFrequency + " MHz.";
	} else if (targetFrequency > 105920) {
	    calculatedFrequency = 105920;
	    errorMessage = "Band centre " + targetFrequency + " would result in " +
		"high-frequency cutoff, setting to " + calculatedFrequency + " MHz.";
	} else if ((targetFrequency > 97392) && (targetFrequency < 101008)) {
	    // The frequency we reset to depends on the selected sideband.
	    if (sideband[selectedBand] == 1) {
		calculatedFrequency = 101008;
	    } else {
		calculatedFrequency = 97392;
	    }
	    errorMessage = "Band centre " + targetFrequency + " would result in a band " +
		"straddling the LSB/USB switchover; setting to " +
		calculatedFrequency + " MHz.";
	} else {
	    calculatedFrequency = targetFrequency;
	}
	// Work out the sideband and the LO.
	if (calculatedFrequency <= 97392) {
	    sideband = -1;
	    loFrequency = (nativeCentreFreq_mhz + calculatedFrequency) / 8;
	} else if (calculatedFrequency >= 101008) {
	    sideband = 1;
	    loFrequency = (calculatedFrequency - nativeCentreFreq_mhz) / 8;
	}
    } else {
	selectedBand = pageGlobals.currentActiveBand;
	calculatedFrequency = pageGlobals.ifCentre_sky_mhz;
	loFrequency = pageGlobals.firstLO_mhz;
	sideband = pageGlobals.sideband;
	errorMessage = "Frequency " + targetFrequency + " MHz is outside of any supported band.";
    }

    return { 'calculatedFrequency': calculatedFrequency,
	     'errorMessage': errorMessage, 'sideband': sideband,
	     'loFrequency': loFrequency, 'selectedBand': selectedBand };
}

function bandFrequencyCalculate(bandFreq) {
    // We call the band-frequency calculator and put the results on the screen.
    // We get the band frequency from the input.
    var targetFrequency = parseInt(bandFreq);

    res = calculateBandFrequency(targetFrequency);

    pageGlobals.sideband = res['sideband'];
    if ((res['selectedBand'] == '15mm') || (res['selectedBand'] == '7mm') ||
	(res['selectedBand'] == '3mm')) {
	pageGlobals.firstLO_mhz = res['loFrequency'];
    }

    
    return res;
}

function digitisedFrequencyCalculate(freqChanged) {
    // We get the digitised band frequency from the input.
    var targetFrequency = parseInt(digitisedBandFreqInput.value);

    //console.log("target freq = " + targetFrequency);
    res = calculateDigitisedFrequency(targetFrequency, freqChanged);

    //digitisedBandFreqCalcMessage.innerHTML = res['errorMessage'];
    //console.log(res);
    pageGlobals.currentActiveBand = res['selectedBand']
    
    if (res['solutionFound'] == true) {
	digitisedBandFreqInput.value = "" + res['calculatedFrequency'];
	pageGlobals.firstLO_mhz = res['loFrequency'];
	pageGlobals.loMultiplier = loMultiplier[pageGlobals.currentActiveBand];
	pageGlobals.digOffset_setting_mhz = res['offsetSolution'].slice();
    }
    // We use the band frequency calculator to do things for us.
    bandFrequencyCalculate(res['calculatedBandFreq']);
}


function calculateFrequencies(freqChanged) {
    digitisedFrequencyCalculate(freqChanged);
    // Using the current first LO, and the current offset for each band,
    // calculate the sky frequencies at the centre down the chain.
    var mixLO_mhz = pageGlobals.firstLO_mhz * pageGlobals.loMultiplier;

    var mixSideband = pageGlobals.sideband;
    //console.log("calc gives LO " + mixLO_mhz + " sideband " + mixSideband);

    pageGlobals.skyfreq_low_mhz = bandSkyFreqs_mhz[pageGlobals.currentActiveBand][0];
    pageGlobals.skyfreq_high_mhz = bandSkyFreqs_mhz[pageGlobals.currentActiveBand][1];
    
    var skyCentre_sky_mhz = pageGlobals.skyfreq_low_mhz +
	(pageGlobals.skyfreq_high_mhz - pageGlobals.skyfreq_low_mhz) / 2;
    //console.log("sky centre freq " + skyCentre_sky_mhz);

    pageGlobals.ifCentre_sky_mhz = mixSideband * ifCentre_band_freq + mixLO_mhz;
    //console.log("IF centre freq " + pageGlobals.ifCentre_sky_mhz);
    if (pageGlobals.currentActiveBand == "16cm") {
	pageGlobals.ifCentre_band_freq_16cm = mixSideband * skyCentre_sky_mhz + mixLO_mhz;
	pageGlobals.ifCentre_sky_mhz = skyCentre_sky_mhz;
    }

    for (var i = 0; i < 4; i++) {
	var bandCentre_band_freq = bandpassFilters_mhz[i][0] +
	    (bandpassFilters_mhz[i][1] - bandpassFilters_mhz[i][0]) / 2;
	pageGlobals.bandCentre_sky_mhz[i] = mixSideband * bandCentre_band_freq + mixLO_mhz;
	//console.log("band " + (i + 1) + " centre sky freq " + pageGlobals.bandCentre_sky_mhz[i]);
	pageGlobals.digCentre_band_mhz[i] = bandpassFilters_mhz[i][0] +
	    pageGlobals.digOffset_setting_mhz[i] + digBandwidth_mhz / 2;
	//console.log("band " + (i + 1) + " centre band freq " + pageGlobals.digCentre_band_mhz[i]);
	pageGlobals.digCentre_sky_mhz[i] = mixSideband *
	    pageGlobals.digCentre_band_mhz[i] + mixLO_mhz;
	//console.log("band " + (i + 1) + " sky freq " + pageGlobals.digCentre_sky_mhz[i]);
    }

}

function changedFreqHandler() {
    return function() {
	calculateFrequencies(true);
	drawDigitisedBands();
    };
}

digitisedBandFreqInput.addEventListener('blur', changedFreqHandler());
digitisedBandFreqInput.addEventListener('keydown', function(ele) {
    if (event.key == "Enter") {
	calculateFrequencies(true);
	drawDigitisedBands();
    }
});

function clearLevel() {
    // We clear the canvas corresponding to the specified level.
    var bottom_pix = pageGlobals.band_canvas_height_pix - bandheight_pix - 3 * bandText_offset_pix;
    var total_height_pix = bandheight_pix + 6 * bandText_offset_pix;
    pageGlobals.band_ctx.clearRect(0, bottom_pix,
				   pageGlobals.band_canvas_width_pix, total_height_pix);
}

function freq2pixels(freqrange_mhz, freq_mhz) {
    // Work out and return the pixel offset for a specified frequency, given
    // a specified frequency range.
    var totalbw_mhz = freqrange_mhz[1] - freqrange_mhz[0];
    //console.log("totalbw = " + totalbw_mhz);
    //console.log(pageGlobals.usable_canvaswidth_pix);
    var freqscaling = pageGlobals.usable_canvaswidth_pix / totalbw_mhz;
    var freqpx = (freq_mhz - freqrange_mhz[0]) * freqscaling;
    return (pageGlobals.usable_canvas_left_pix + freqpx);
}

function drawBand(freq_centre_mhz, sky_centre_mhz, bw_mhz, sky_sideband,
		  colour, band_number, draw_band_freq, draw_sky_freq, draw_title,
		  fill_range_mhz, fill_colour) {
    //console.log("drawing band with centre freq " + freq_centre_mhz);
    // We draw a band shape for a particular level, centred at
    // a specified frequency and bandwidth, in a specified colour.
    // Get the frequency range first.
    var freqrange_mhz = levelFrequencies();
    if (freqrange_mhz[0] < 100) {
	//console.log("Level " + level + " not recognised, aborting band draw");
	return;
    }
    // Find the bottom of this level.
    var bottom_pix = pageGlobals.band_canvas_height_pix;
    // We now make an array of x and y positions to represent the band on
    // the canvas.
    var band_xpos_pix = [ 0, 0, 0, 0 ];
    var band_ypos_pix = [ bottom_pix, (bottom_pix - bandheight_pix),
			  (bottom_pix - bandheight_pix), bottom_pix ];
    // The first point is the bottom edge of the band after the rolloff.
    var bottom_edge_freq_mhz = freq_centre_mhz - bw_mhz / 2;
    var bottom_edge_sky_mhz = sky_centre_mhz - sky_sideband * bw_mhz / 2;
    band_xpos_pix[0] = freq2pixels(freqrange_mhz, bottom_edge_freq_mhz - extrabw_mhz);
    // Then the bottom edge of the band, not including rolloff.
    band_xpos_pix[1] = freq2pixels(freqrange_mhz, bottom_edge_freq_mhz);
    //console.log(band_xpos_pix);
    // Then the top edge of the band, not including rolloff.
    var top_edge_freq_mhz = freq_centre_mhz + bw_mhz / 2;
    var top_edge_sky_mhz = sky_centre_mhz + sky_sideband * bw_mhz / 2;
    band_xpos_pix[2] = freq2pixels(freqrange_mhz, top_edge_freq_mhz);
    // Then the top edge of the band, after the rolloff.
    band_xpos_pix[3] = freq2pixels(freqrange_mhz, top_edge_freq_mhz + extrabw_mhz);

    // Create the path that represents the band.
    pageGlobals.band_ctx.beginPath();
    pageGlobals.band_ctx.moveTo(band_xpos_pix[0], band_ypos_pix[0]);
    var i;
    for (i = 1; i < 4; i++) {
	pageGlobals.band_ctx.lineTo(band_xpos_pix[i], band_ypos_pix[i]);
    }
    // Set the colour for the line, and then stroke the band shape.
    pageGlobals.band_ctx.strokeStyle = colour;
    pageGlobals.band_ctx.fillStyle = colour;
    pageGlobals.band_ctx.stroke();

    // Now label the band frequencies below the band.
    pageGlobals.band_ctx.font = "12px Arial";
    pageGlobals.band_ctx.textBaseline = "middle";
    pageGlobals.band_ctx.textAlign = "center";
    // We label the bottom and top edge frequencies.
    var bandfreq_text_ypos_pix = bottom_pix +
	((band_number % 2) + 1) * bandText_offset_pix;
    if (draw_band_freq) {
	pageGlobals.band_ctx.fillText("" + bottom_edge_freq_mhz, band_xpos_pix[1],
		     bandfreq_text_ypos_pix);
	pageGlobals.band_ctx.fillText("" + top_edge_freq_mhz, band_xpos_pix[2], bandfreq_text_ypos_pix);
    }

    // And the sky frequencies above the band.
    var skyfreq_text_ypos_pix = bottom_pix - bandheight_pix -
	((band_number % 2) + 1) * bandText_offset_pix;
    var middle_xpos = band_xpos_pix[1] + (band_xpos_pix[2] - band_xpos_pix[1]) / 2;
    if (draw_sky_freq) {
	pageGlobals.band_ctx.fillText("" + bottom_edge_sky_mhz, band_xpos_pix[1], skyfreq_text_ypos_pix);
	pageGlobals.band_ctx.fillText("" + top_edge_sky_mhz, band_xpos_pix[2], skyfreq_text_ypos_pix);
	pageGlobals.band_ctx.fillText("" + sky_centre_mhz, middle_xpos, skyfreq_text_ypos_pix);
    }

    // If required, fill a frequency range.
    if (fill_range_mhz != null) {
	// We make a rectangle which highlights a frequency range.
	var fill_xpos = freq2pixels(freqrange_mhz, fill_range_mhz[0]);
	var fill_width = freq2pixels(freqrange_mhz, fill_range_mhz[1]) - fill_xpos;
	var fill_ypos = band_ypos_pix[1];
	var fill_height = band_ypos_pix[0] - fill_ypos;
	pageGlobals.band_ctx.fillStyle = fill_colour;
	pageGlobals.band_ctx.strokeStyle = fill_colour;
	pageGlobals.band_ctx.fillRect(fill_xpos, fill_ypos, fill_width, fill_height);
    }
    
    // Now label the level on the left.
    if (draw_title) {
	pageGlobals.band_ctx.fillStyle = "black";
	pageGlobals.band_ctx.strokeStyle = "black";
	pageGlobals.band_ctx.textAlign = "left";
	pageGlobals.band_ctx.textBaseline = "top";
	pageGlobals.band_ctx.fillText(levelNames[0], 0, bottom_pix - bandheight_pix / 2);
    }
}

function drawDigitisedBands() {
    isStandard();
    clearLevel();
    var i;
    var treq = true;
    for (i = 0; i < 4; i++) {
	//console.log(i + " " + pageGlobals.digCentre_band_mhz[i] + " " +
	//	    pageGlobals.digCentre_sky_mhz[i]);
	if (pageGlobals.digOffset_setting_mhz[i] < 0) {
	    continue;
	}
	drawBand(pageGlobals.digCentre_band_mhz[i], pageGlobals.digCentre_sky_mhz[i],
		 digBandwidth_mhz, pageGlobals.sideband, band_colours[i], i,
		 false, true, treq, null, null);
	treq = false;
    }
    // Only show the correct standard buttons.
    if (pageGlobals.currentActiveBand == "16cm") {
	document.getElementById("offsets_4cm").classList.add("hidden");
	document.getElementById("offsets_16cm").classList.remove("hidden");
    } else {
	document.getElementById("offsets_4cm").classList.remove("hidden");
	document.getElementById("offsets_16cm").classList.add("hidden");
    }
    var editallow = (pageGlobals.customSelected == true) &&
	(pageGlobals.selectedStandard == "custom");
    for (i = 0; i < 4; i++) {
	document.getElementById("offset_custom_band" + (i + 1)).readOnly = !editallow;
    }
}

const setOffset = function(standard) {
    return function() {
	// Change the selection on the page.
	Object.keys(digOffset_standards).forEach((dstandard) => {
	    var offname = "offset_" + dstandard;
	    if (dstandard != standard) {
		document.getElementsByName(offname)[0].classList.remove("active");
	    } else {
		document.getElementsByName(offname)[0].classList.add("active");
	    }
	});
	if (standard == "custom") {
	    // We copy the current settings into the offsets.
	    for (var i = 0; i < 4; i++) {
		digOffset_standards[standard][i] =
		    parseInt(document.getElementById("offset_custom_band" + (i + 1)).value);
	    }
	    pageGlobals.customSelected = true;
	} else {
	    pageGlobals.customSelected = false;
	}
	
	pageGlobals.selectedStandard = standard;
	for (var i = 0; i < 4; i++) {
	    pageGlobals.digOffset_setting_mhz[i] =
		digOffset_standards[standard][i];
	    document.getElementById("offset_custom_band" + (i + 1)).value =
		digOffset_standards[standard][i];
	}
	calculateFrequencies(false);
	drawDigitisedBands();
    };
}

calculateFrequencies(true);
drawDigitisedBands();

// Get handles to the offset selection buttons and indicators.
var digOffset_standardButtons = {};
Object.keys(digOffset_standards).forEach((standard) => {
    var offname = "offset_" + standard;
    const docels = document.getElementsByName(offname);
    digOffset_standardButtons[standard] = docels[0];
    digOffset_standardButtons[standard].addEventListener('click', setOffset(standard));
});

function changedOffsetHandler(ele) {
    return function() {
	if ((ele == true) && (event.key != "Enter")) {
	    return;
	}
	for (var i = 0; i < 4; i++) {
	    var noff = parseInt(document.getElementById("offset_custom_band" + (i + 1)).value);
	    if (noff < 0) {
		noff = -1;
	    }
	    if (noff > 800) {
		noff = 800;
	    }
	    var noffsetting = noff % 160;
	    if (noffsetting > 0) {
		if (noffsetting <= 80) {
		    noff -= noffsetting;
		} else {
		    noff += (160 - noffsetting);
		}
	    }
	    pageGlobals.digOffset_setting_mhz[i] = noff;
	}
	calculateFrequencies(false);
	drawDigitisedBands();
    };
}

for (var i = 0; i < 4; i++) {
    var offname = "offset_custom_band" + (i + 1);
    document.getElementById(offname).addEventListener('blur', changedOffsetHandler(false));
    document.getElementById(offname).addEventListener('keydown', changedOffsetHandler(true));
}

// END FREQUENCY CALCULATOR CODE

// START CONTINUUM MODE CODE

async function getCorrelatorModes() {
    const url = "https://www.narrabri.atnf.csiro.au/observing/correlator_settings.json";
    try {
	const response = await fetch(url);
	if (!response.ok) {
	    throw new Error("Response status: ${response.status}");
	}

	var rawmodes = await response.json();

	// We summarise the modes here.
	console.log(rawmodes);
	pageGlobals.correlatorModes = [];
	for (var i = 0; i < rawmodes.length; i++) {
	    if ((rawmodes[i].active == false) ||
		(rawmodes[i].compatible_receivers['4cm'] == false)) {
		continue;
	    }
	    var cmode = { 'name': rawmodes[i].name,
			  'spectral_points_per_subband': rawmodes[i].spectral_points_per_subband,
			  'zooms': [] };
	    if ('zoom' in rawmodes[i]) {
		for (var j = 0; j < rawmodes[i].zoom.length; j++) {
		    // See if this zoom has already been added.
		    var newmode = true;
		    for (var k = 0; k < cmode.zooms.length; k++) {
			if ((cmode.zooms[k].spectral_points_per_zoom ==
			     rawmodes[i].zoom[j].points) &&
			    (cmode.zooms[k].zoom_bandwidth_mhz ==
			     (rawmodes[i].zoom[j].bandwidth / 1000))) {
			    newmode = false;
			    cmode.zooms[k].navailable += 1;
			    break;
			}
		    }
		    if (newmode == true) {
			cmode.zooms.push({
			    'navailable': 1,
			    'spectral_points_per_zoom': rawmodes[i].zoom[j].points,
			    'zoom_bandwidth_mhz': rawmodes[i].zoom[j].bandwidth / 1000
			});
		    }
		}
	    }
	    pageGlobals.correlatorModes.push(cmode);
	}

	// And then add a custom mode.
	cmode = { 'name': "Custom",
		  'spectral_points_per_subband': 128,
		  'zooms': [ { 'navailable': 1, 'spectral_points_per_zoom': 1024,
			       'zoom_bandwidth_mhz': 1 } ] };
	pageGlobals.correlatorModes.push(cmode);
	
	console.log(pageGlobals.correlatorModes);
    } catch (error) {
	console.error(error.message);
    }
}

var corrmode_select = document.getElementById("correlatorModeSelect");

async function populateCorrelatorModes() {
    await getCorrelatorModes();
    for (var i = 0; i < pageGlobals.correlatorModes.length; i++) {
	var cmode = pageGlobals.correlatorModes[i];
	
	var opt = document.createElement("option");
	opt.value = cmode.name;
	opt.innerHTML = cmode.name;
	corrmode_select.appendChild(opt);
    }
}

populateCorrelatorModes();

function calcSpecRes_khz(bw_mhz, num_chan) {
    return (parseFloat(bw_mhz) * 1000.0 / parseFloat(num_chan));
}

function getCorrMode() {
    if (corrmode_select.value == "") {
	return null;
    }
    
    for (var i = 0; i < pageGlobals.correlatorModes.length; i++) {
	var cmode = pageGlobals.correlatorModes[i];
	if (corrmode_select.value != cmode.name) {
	    continue;
	}
	return cmode;
    }
    return null;
}

function populateZoomProducts(zoomnum) {
    // Clear the options from the select.
    var zsel = document.getElementById("zoomProductSelect" + zoomnum);
    if (zsel == null) {
	return;
    }
    while (zsel.length > 0) {
	zsel.remove(0);
    }
    var zopt = Object.assign(document.createElement("option"), {
	value: "", innerHTML: "-- Select Product --"
    });
    zsel.appendChild(zopt);
    
    // Get the name of the correlator mode to show from the select option.
    if (corrmode_select.value == "") {
	return;
    }
    
    for (var i = 0; i < pageGlobals.correlatorModes.length; i++) {
	var cmode = pageGlobals.correlatorModes[i];
	if (corrmode_select.value != cmode.name) {
	    continue;
	}
	for (j = 0; j < cmode.zooms.length; j++) {
	    zopt = Object.assign(document.createElement("option"), {
		value: j,
		innerHTML: "Zoom " + (j + 1)
	    });
	    zsel.appendChild(zopt);
	}
    }
}

function showCorrelatorMode() {
    // Get the name of the correlator mode to show from the select option.
    if (corrmode_select.value == "") {
	document.getElementById("mode_continuum").classList.add("hidden");
	for (var j = 0; j < 4; j++) {
	    var zn = (j + 1);
	    document.getElementById("mode_zoom" + zn).classList.add("hidden");
	}
	return;
    }
    for (var i = 0; i < pageGlobals.correlatorModes.length; i++) {
	var cmode = pageGlobals.correlatorModes[i];
	if (corrmode_select.value != cmode.name) {
	    continue;
	}
	var allowedit = false;
	if (cmode.name == "Custom") {
	    allowedit = true;
	}
	document.getElementById("mode_continuum").classList.remove("hidden");
	var cont_chans = document.getElementById('mode_continuum_numchan');
	cont_chans.value = "" + (cmode.spectral_points_per_subband * 15);
	cont_chans.readOnly = !allowedit;
	document.getElementById("mode_continuum_specres").innerHTML =
	    "" + calcSpecRes_khz(128, cmode.spectral_points_per_subband);

	for (var j = 0; j < 4; j++) {
	    var zn = (j + 1);
	    if (j >= cmode.zooms.length) {
		document.getElementById("mode_zoom" + zn).classList.add("hidden");
	    } else {
		document.getElementById("mode_zoom" + zn).classList.remove("hidden");
		var zavail = document.getElementById("mode_zoom" + zn + "_numavailable");
		zavail.value = cmode.zooms[j].navailable;
		zavail.readOnly = !allowedit;
		var zchan = document.getElementById("mode_zoom" + zn + "_numchan");
		zchan.value = cmode.zooms[j].spectral_points_per_zoom;
		zchan.readOnly = !allowedit;
		var zbw = document.getElementById("mode_zoom" + zn + "_bandwidth");
		zbw.value = cmode.zooms[j].zoom_bandwidth_mhz;
		zbw.readOnly = !allowedit;
		document.getElementById("mode_zoom" + zn + "_specres").innerHTML =
		    "" + calcSpecRes_khz(cmode.zooms[j].zoom_bandwidth_mhz,
					 cmode.zooms[j].spectral_points_per_zoom);
	    }
	}

	// Alter any existing zoom specifications.
	var j = 1;
	var zsel = document.getElementById("zoomProductSelect" + j);
	while (zsel != null) {
	    populateZoomProducts(j);
	    j++;
	    zsel = document.getElementById("zoomProductSelect" + j);
	}
	
	break;
    }
}

function updateCorrelatorMode() {
    if (corrmode_select.value != "Custom") {
	return;
    }
    // Find the custom mode.
    for (var i = 0; i < pageGlobals.correlatorModes.length; i++) {
	var cmode = pageGlobals.correlatorModes[i];
	if (corrmode_select.value != cmode.name) {
	    continue;
	}

	cmode.spectral_points_per_subband =
	    parseInt(document.getElementById("mode_continuum_numchan").value) / 15;
	for (var j = 0; j < 4; j++) {
	    var zn = (j + 1);
	    if (j >= cmode.zooms.length) {
		break;
	    }
	    cmode.zooms[j].navailable =
		parseInt(document.getElementById("mode_zoom" + zn + "_numavailable").value);
	    cmode.zooms[j].spectral_points_per_zoom =
		parseInt(document.getElementById("mode_zoom" + zn + "_numchan").value);
	    cmode.zooms[j].zoom_bandwidth_mhz =
		parseInt(document.getElementById("mode_zoom" + zn + "_bandwidth").value);
	    
	}
    }
    
    showCorrelatorMode();
}

corrmode_select.addEventListener('change', showCorrelatorMode);
const blurlist = [ "mode_continuum_numchan",
		   "mode_zoom1_numavailable", "mode_zoom1_numchan", "mode_zoom1_bandwidth",
		   "mode_zoom2_numavailable", "mode_zoom2_numchan", "mode_zoom2_bandwidth",
		   "mode_zoom3_numavailable", "mode_zoom3_numchan", "mode_zoom3_bandwidth",
		   "mode_zoom4_numavailable", "mode_zoom4_numchan", "mode_zoom4_bandwidth" ];
for (var i = 0; i < blurlist.length; i++) {
    document.getElementById(blurlist[i]).addEventListener('blur', updateCorrelatorMode);
}

// END CONTINUUM MODE CODE

// START ZOOM MODE CODE

pageGlobals.currentZoomEntry = 0;

const lineFrequencies = [
    { 'name': "--Choose line--", 'value': 0 },
    { 'name': 'HI = 1.420405752', 'value': 1.420405752 },
    { 'name': 'OH = 1.6122310', 'value': 1.6122310 },
    { 'name': 'OH = 1.6654018', 'value': 1.6654018 },
    { 'name': 'OH = 1.6673590', 'value': 1.6673590 },
    { 'name': 'OH = 1.7205300', 'value': 1.7205300 },
    { 'name': 'H2CO = 4.829660', 'value': 4.829660 },
    { 'name': 'CH3OH = 6.668518', 'value': 6.668518 },
    { 'name': 'HC3N = 9.098332', 'value': 9.098332 },
    { 'name': 'CH3OH = 12.178593', 'value': 12.178593 },
    { 'name': 'H2CO = 14.488490', 'value': 14.488490 },
    { 'name': 'C3H2 = 18.343145', 'value': 18.343145 },
    { 'name': 'H2O = 22.23507985', 'value': 22.23507985 },
    { 'name': 'NH3 = 23.694506', 'value': 23.694506 },
    { 'name': 'NH3 = 23.722634', 'value': 23.722634 },
    { 'name': 'NH3 = 23.870130', 'value': 23.870130 },
    { 'name': 'SiO = 42.820570', 'value': 42.820570 },
    { 'name': 'SiO = 43.122090', 'value': 43.122090 },
    { 'name': 'SiO = 43.423853', 'value': 43.423853 },
    { 'name': 'CS = 48.990964', 'value': 48.990964 },
    { 'name': 'DCO+ = 72.039331', 'value': 72.039331 },
    { 'name': 'SiO = 85.640456', 'value': 85.640456 },
    { 'name': 'SiO = 86.243442', 'value': 86.243442 },
    { 'name': 'H13CO+ = 86.754294', 'value': 86.754294 },
    { 'name': 'SiO = 86.846998', 'value': 86.846998 },
    { 'name': 'HCN = 88.641847', 'value': 88.641847 },
    { 'name': 'HCO+ = 89.188518', 'value': 89.188518 },
    { 'name': 'HNC = 90.663574', 'value': 90.663574 },
    { 'name': 'N2H+ = 93.173809', 'value': 93.173809 },
    { 'name': 'CS = 97.980968', 'value': 97.980968 },
    { 'name': 'C18O = 109.782182', 'value': 109.782182 },
    { 'name': '13CO = 110.20137', 'value': 110.20137 },
    { 'name': 'CO = 115.271203', 'value': 115.271203 }
];

function transferRestFrequency(bevt) {
    var selectorId = bevt.target.id.replace("freqTransfer", "zoomRestSelect");
    var freqInputId = bevt.target.id.replace("freqTransfer", "zoomFreqInput");
    document.getElementById(freqInputId).value =
	document.getElementById(selectorId).value * 1000;
}

const zoom_table_body = document.getElementById("zoom_table_body");
function addZoomEntry() {
    pageGlobals.currentZoomEntry += 1;
    var ztr = document.createElement("tr");
    var zth = document.createElement("th");
    zth.innerHTML = "Zoom " + pageGlobals.currentZoomEntry + ":";
    ztr.appendChild(zth);

    zth = document.createElement("th");
    zth.innerHTML = "Frequency (MHz):";
    ztr.appendChild(zth);

    var ztd = document.createElement("td");
    var zinp = Object.assign(document.createElement("input"), {
	type: "text", className: "zoomfreqinput", size: "7", value: "",
	id: "zoomFreqInput" + pageGlobals.currentZoomEntry
    });
    ztd.appendChild(zinp);
    ztr.appendChild(ztd);

    ztd = document.createElement("td");
    var ztran = Object.assign(document.createElement("button"), {
	type: "button", id: "freqTransfer" + pageGlobals.currentZoomEntry,
	innerHTML: "&#x2B05;", className: "arrowbutton"
    });
    ztran.addEventListener("click", transferRestFrequency);
    ztd.appendChild(ztran);
    ztr.appendChild(ztd);
    
    zth = document.createElement("th");
    zth.innerHTML = "Rest Freq (GHz):";
    ztr.appendChild(zth);
    
    ztd = document.createElement("td");
    var zsel = Object.assign(document.createElement("select"), {
	id: "zoomRestSelect" + pageGlobals.currentZoomEntry
    });
    for (var i = 0; i < lineFrequencies.length; i++) {
	var zopt = Object.assign(document.createElement("option"), {
	    value: lineFrequencies[i].value,
	    innerHTML: lineFrequencies[i].name
	});
	zsel.appendChild(zopt);
    }
    ztd.appendChild(zsel);
    ztr.appendChild(ztd);

    zth = document.createElement("th");
    zth.innerHTML = "Product:";
    ztr.appendChild(zth);

    ztd = document.createElement("td");
    var zprod = Object.assign(document.createElement("select"), {
	id: "zoomProductSelect" + pageGlobals.currentZoomEntry
    });
    ztd.appendChild(zprod);
    ztr.appendChild(ztd);
    
    zth = document.createElement("th");
    zth.innerHTML = "Smoothing:";
    ztr.appendChild(zth);

    ztd = document.createElement("td");
    zinp = Object.assign(document.createElement("input"), {
	type: "text", className: "zoomfreqinput", size: "3", value: "1",
	id: "zoomSmoothInput" + pageGlobals.currentZoomEntry
    });
    ztd.appendChild(zinp);
    ztr.appendChild(ztd);

    zoom_table_body.appendChild(ztr);

    populateZoomProducts(pageGlobals.currentZoomEntry);
    
}
addZoomEntry();

document.getElementById("morezoomsbutton").addEventListener("click", addZoomEntry);

// END ZOOM MODE CODE

// START CALCULATION CODE

function switchCalcType() {
    var enableSensitivity = document.getElementById("data-calculate-sensitivity").checked;
    var enableIntegration = document.getElementById("data-calculate-integration").checked;

    var showSens = false;
    var showInt = false;
    if (enableSensitivity && !enableIntegration) {
	showSens = true;
    } else if (enableIntegration && !enableSensitivity) {
	showInt = true;
    }
    if (showSens == true) {
	document.getElementById("calculate-sensitivity-row").classList.remove("hidden");
    } else {
	document.getElementById("calculate-sensitivity-row").classList.add("hidden");
    }
    if (showInt == true) {
	document.getElementById("calculate-integration-row").classList.remove("hidden");
    } else {
	document.getElementById("calculate-integration-row").classList.add("hidden");
    }
}
document.getElementById("data-calculate-sensitivity").addEventListener("click", switchCalcType);
document.getElementById("data-calculate-integration").addEventListener("click", switchCalcType);

function getSelectionFromName(name) {
    var sel = "";
    document.getElementsByName(name).forEach(function (cv, ci, lo) {
	if (cv.checked) {
	    sel = cv.value;
	}
    });
    return sel;
}

function getSelectedConfig() {
    return getSelectionFromName("data-array");
}

function getSelectedWeighting() {
    return getSelectionFromName("data-image-weight");
}

function getSelectedSeason() {
    return getSelectionFromName("data-season");
}

function getSelectedWeather() {
    return getSelectionFromName("show-weather");
}

pageGlobals.selectedWeather = getSelectedWeather();
function changeWeatherDisplay() {
    var weather = getSelectedWeather();
    var els = document.getElementsByClassName(pageGlobals.selectedWeather);
    for (const el of els) {
	el.classList.add("hidden");
    }
    els = document.getElementsByClassName(weather);
    for (const el of els) {
	el.classList.remove("hidden");
    }
    pageGlobals.selectedWeather = weather;
}
document.getElementsByName("show-weather").forEach(function(cv, ci, lo) {
    cv.addEventListener("click", changeWeatherDisplay);
});

const calcScriptUrl = "https://www.narrabri.atnf.csiro.au/cgi-bin/obstools/atsenscalc_bigcat_web2.py";
const weatherSuffixes = [ "Best", "Typical", "Worst" ];
const weatherClasses = [ "bestWeather", "typicalWeather", "worstWeather" ];

function fillTable(jres, otable, pname, aidx, showunits, hid, weather) {
    var s = "";

    var p = jres;
    for (var i = 0; i < otable.length; i++) {
	p = p[otable[i]];
    }
    if (!p) {
	return;
    }
    
    if (aidx < 0) {
	if (otable.includes(pname) == false) {
	    if (pname in p) {
		s = p[pname];
	    } else {
		// We can't do this.
		return;
	    }
	} else {
	    s = p;
	}
    } else if (weather == false) {
	if (otable.includes(pname) == false) {
	    if (pname in p) {
		s = p[pname][aidx];
	    } else {
		return;
	    }
	} else {
	    s = p[aidx];
	}
    }
    if (showunits == true) {
	s = s + " " + jres.units[pname];
    }
    if (weather == false) {
	var hel = document.getElementById(hid);
	if (hel.nodeName == "A") {
	    hel.setAttribute("href", "/" + s);
	} else if (hel.nodeName == "IMG") {
	    hel.setAttribute("src", "/" + s);
	} else {
	    document.getElementById(hid).innerHTML = s;
	}
    } else {
	for (var i = 0; i < 3; i++) {
	    if (otable.includes(pname) == false) {
		if (pname in p) {
		    s = p[pname][aidx + i];
		} else {
		    continue;
		}
	    } else {
		s = p[aidx + i];
	    }
	    if (showunits == true) {
		s = s + " " + jres.units[pname];
	    }
	    document.getElementById(hid + weatherSuffixes[i]).innerHTML = s;
	}
    }
}

const bandResultMap = [
    [ "AntennaEfficiency", "antenna_efficiency", -1, [ "parameters" ], true, false ],
    [ "IntegrationTime", "integration_time", -1, [ "source_imaging" ], true, false ],
    [ "CentralFrequency", "central_frequency", -1, [ "parameters" ], true, false ],
    [ "Bandwidth", "effective_bandwidth", -1, [ "continuum" ], true, false ],
    [ "SystemTemperature", "system_temperature", 0, [ "sensitivities" ], true, true ],
    [ "AntennaSensitivity", "antenna_sensitivity", 0, [ "sensitivities" ], true, true ],
    [ "ArraySensitivity", "array_sensitivity", 0, [ "sensitivities" ], true, true ],
    [ "ContinuumRMS", "rms_noise_level", 0, [ "sensitivities", "rms_noise_level", "continuum" ],
      true, true ],
    [ "ContinuumBTS", "brightness_temperature_sensitivity", 0,
      [ "sensitivities", "brightness_temperature_sensitivity", "continuum" ], true, true ],
    [ "SpectralRMS", "rms_noise_level", 0, [ "sensitivities", "rms_noise_level", "spectral" ],
      true, true ],
    [ "SpectralBTS", "brightness_temperature_sensitivity", 0,
      [ "sensitivities", "brightness_temperature_sensitivity", "spectral" ], true, true ],
    [ "PrimaryBeamFWHM", "field_of_view", -1, [ "source_imaging" ], true, false ],
    [ "SynthesisedBeamFWHM1", "synthesised_beam_size", 0, [ "source_imaging" ], false, false ],
    [ "SynthesisedBeamFWHM2", "synthesised_beam_size", 1, [ "source_imaging" ], true, false ],
    [ "VelocityWidth", "spectral_bandwidth", -1, [ "continuum" ], true, false ],
    [ "VelocityResolution", "spectral_channel_resolution", -1, [ "continuum" ], true, false ],
    [ "SensPlotAnchor", "output_plot", -1, [], false, false ],
    [ "SensPlotImg", "output_plot", -1, [], false, false ]
];

const zoomResultMap = [
    [ "CentralFreq", "zoom_frequency", -1, [ "parameters" ], true, false ],
    [ "IntegrationTime", "integration_time", -1, [ "source_imaging" ], true, false ],
    [ "VelocityWidth", "spectral_bandwidth", -1, [ "gs" ], true, false ],
    [ "VelocityRes", "spectral_channel_resolution", -1, [ "gs" ], true, false ],
    [ "PrimaryBeamFWHM", "field_of_view", -1, [ "source_imaging" ], true, false ],
    [ "PrimaryBeamFWHM", "field_of_view_zoom", -1, [ "source_imaging" ], true, false ],
    [ "SynthesisedBeamFWHM1", "synthesised_beam_size", 0, [ "source_imaging" ], false, false ],
    [ "SynthesisedBeamFWHM1", "synthesised_beam_size_zoom", 0, [ "source_imaging" ], false, false ],
    [ "SynthesisedBeamFWHM2", "synthesised_beam_size", 1, [ "source_imaging" ], true, false ],
    [ "SynthesisedBeamFWHM2", "synthesised_beam_size_zoom", 1, [ "source_imaging" ], true, false ],
    [ "SystemTemperature", "system_temperature", 0, [ "sensitivities" ], true, true ],
    [ "SystemTemperature", "specific_zoom_system_temperature", 0, [ "sensitivities" ], true, true ],
    [ "SpectralRMS", "rms_noise_level", 0, [ "sensitivities", "rms_noise_level", "zoom" ], true, true ],
    [ "SpectralRMS", "rms_noise_level", 0, [ "sensitivities", "rms_noise_level", "specific_zoom" ],
      true, true ],
    [ "SpectralBTS", "brightness_temperature_sensitivity", 0,
      [ "sensitivities", "brightness_temperature_sensitivity", "zoom" ], true, true ],
    [ "SpectralBTS", "brightness_temperature_sensitivity", 0,
      [ "sensitivities", "brightness_temperature_sensitivity", "specific_zoom" ], true, true ],
];

const staticResultMap = [
    [ "TemperatureBest", "temperature", -1,
      [ "parameters", "atmospheric_conditions", "best" ], true, false ],
    [ "TemperatureTypical", "temperature", -1,
      [ "parameters", "atmospheric_conditions", "typical" ], true, false ],
    [ "TemperatureWorst", "temperature", -1,
      [ "parameters", "atmospheric_conditions", "worst" ], true, false ],
    [ "PressureBest", "pressure", -1,
      [ "parameters", "atmospheric_conditions", "best" ], true, false ],
    [ "PressureTypical", "pressure", -1,
      [ "parameters", "atmospheric_conditions", "typical" ], true, false ],
    [ "PressureWorst", "pressure", -1,
      [ "parameters", "atmospheric_conditions", "worst" ], true, false ],
    [ "HumidityBest", "humidity", -1,
      [ "parameters", "atmospheric_conditions", "best" ], true, false ],
    [ "HumidityTypical", "humidity", -1,
      [ "parameters", "atmospheric_conditions", "typical" ], true, false ],
    [ "HumidityWorst", "humidity", -1,
      [ "parameters", "atmospheric_conditions", "worst" ], true, false ],
    [ "continuumWeightingType", "weighting_scheme", -1, [ "source_imaging" ], false, false ],
    [ "continuumWeightingFactor", "beam_weighting_factor", -1, [ "source_imaging" ], false, false ],
    [ "obsNumAntennas", "n_antenna", -1, [ "parameters" ], false, false ],
    [ "obsNumBaselines", "n_baselines", -1, [ "parameters" ], false, false ],
    [ "obsArrayConfig", "configuration", -1, [ "parameters" ], false, false ],
    [ "obsMaxBaselineLength", "maximum_baseline_length", -1, [ "source_imaging" ], true, false ],
    [ "spectralChannelResolution", "correlator_channel_bandwidth", -1, [ "continuum" ], true, false ]
];

function getSpecificZooms(bandnum, genGeneral) {
    var bidx = bandnum - 1;
    
    if ((bidx >= 0) && (pageGlobals.digOffset_setting_mhz[bidx] < 0)) {
	return null;
    }

    var bfreq = 0;
    if (bidx >= 0) {
	bfreq = pageGlobals.digCentre_sky_mhz[bidx];
    }
    // Make a list of all the zooms in this band.
    var zfreqs = [];
    var znum = 1;
    while (true) {
	var zinp = document.getElementById("zoomFreqInput" + znum);
	if (zinp == null) {
	    break;
	}
	var zsel = document.getElementById("zoomProductSelect" + znum);
	if (zsel.value != "") {
	    var zf = parseInt(zinp.value);
	    if (!isNaN(zf)) {
		var fd = Math.abs(zf - bfreq);
		if ((fd <= 960) || (bidx < 0)) {
		    // This zoom is within our band, so we have to calculate it.
		    var zprod = parseInt(zsel.value);
		    var cmode = getCorrMode();
		    
		    zfreqs.push({
			"zoomNumber": znum,
			"frequency": zf,
			"product": zprod,
			"numChans": cmode.zooms[zprod].spectral_points_per_zoom,
			"bandwidth": cmode.zooms[zprod].zoom_bandwidth_mhz,
			"smoothing": parseInt(document.getElementById("zoomSmoothInput" + znum).value),
			"restFreq": parseFloat(document.getElementById("zoomRestSelect" + znum).value)
		    });
		}
	    }
	}
	znum += 1;
    }

    if ((zfreqs.length == 0) && (genGeneral == true)) {
	// We need to create general zooms.
	var cmode = getCorrMode();
	znum = 1;
	for (var i = 0; i < cmode.zooms.length; i++) {
	    zfreqs.push({
		"zoomNumber": (i + 1),
		"product": (i + 1),
		"numChans": cmode.zooms[i].spectral_points_per_zoom,
		"bandwidth": cmode.zooms[i].zoom_bandwidth_mhz,
		"smoothing": 1
	    });
	    znum++;
	}
    }

    return { "zfreqs": zfreqs, "znum": znum };
}

const calcButton = document.getElementById("proceed_calculate");
function checkCalculating() {
    var isCalculating = false;
    Object.keys(pageGlobals.currentlyCalculating).forEach((band) => {
	if (pageGlobals.currentlyCalculating[band] <= 0) {
	    delete pageGlobals.currentlyCalculating[band];
	} else {
	    isCalculating = true;
	}
    });

    if (isCalculating == true) {
	calcButton.innerHTML = "CALCULATING...";
	calcButton.disabled = true;
    } else {
	calcButton.innerHTML = "CALCULATE";
	calcButton.disabled = false;
    }
}

function showCalculationError(bandnum, message) {
    var errBox = document.getElementById("calculation_errors");
    var errList = document.getElementById("error_list");
    if (!errBox || !errList) {
	return;
    }
    var fullMsg = (bandnum ? ("Band " + bandnum + ": ") : "") + String(message);
    for (var i = 0; i < errList.children.length; i++) {
	if (errList.children[i].textContent === fullMsg) {
	    errBox.classList.remove("hidden");
	    return;
	}
    }
    var eli = document.createElement("li");
    eli.textContent = fullMsg;
    errList.appendChild(eli);
    errBox.classList.remove("hidden");
    errBox.scrollIntoView();
}

function bandFiller(bandnum, zoomnum, genZoom) {
    return function(jsonResponse) {
	console.log(jsonResponse);

	var bname = "band" + bandnum
	pageGlobals.currentlyCalculating[bname] -= 1;
	checkCalculating();

	if (!jsonResponse || ("error" in jsonResponse)) {
	    showCalculationError(
		bandnum,
		(jsonResponse && jsonResponse.error) ? jsonResponse.error : "Invalid response from calculator."
	    );
	    return;
	}
	
	for (var i = 0; i < bandResultMap.length; i++) {
	    var brm = bandResultMap[i];
	    var bid = bname + brm[0];
	    fillTable(jsonResponse, brm[3], brm[1],
		      brm[2], brm[4], bid, brm[5]);
	}
	for (var i = 0; i < staticResultMap.length; i++) {
	    var srm = staticResultMap[i];
	    fillTable(jsonResponse, srm[3], srm[1], srm[2], srm[4], srm[0], srm[5]);
	}
	if (zoomnum > 0) {
	    var zid = "zoom" + zoomnum + "SpecRes";
	    fillTable(jsonResponse, [ "zoom" ], "channel_bandwidth", -1, true, zid, false);
	    
	    for (var i = 0; i < zoomResultMap.length; i++) {
		var zrm = zoomResultMap[i];
		var tchange = [...zrm[3]];
		var tpos = tchange.indexOf("gs");
		if (tpos >= 0) {
		    if (genZoom == true) {
			tchange[tpos] = "zoom";
		    } else {
			tchange[tpos] = "specific_zoom";
		    }
		}
		zid = bname + "zoom" + zoomnum + zrm[0];
		fillTable(jsonResponse, tchange, zrm[1], zrm[2], zrm[4], zid, zrm[5]);
	    }
	}
    };
}

/*const fetch_retry = (url, options, n) => fetch(url, options).catch(function(error) {
    if (n < 1) throw error;
    console.log("Error encountered, retrying...");
    console.log(error);
    return fetch_retry(url, options, n - 1);
});*/

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetch_retry(url, options, maxRetries = 4, timeoutMs = 30000) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
	    const resp = await fetch(url, { ...options, signal: controller.signal });
	    if (resp.ok) {
		const text = await resp.text();
		if (text.trim()) {
		    try {
			return JSON.parse(text); // Valid results OR {"error": "..."} -> don't retry
		    } catch (_) {
			// Empty/HTML/truncated 200 OK -> fall through and retry
		    }
		}
	    } else if (resp.status < 500 && resp.status !== 429) {
		const err = new Error("HTTP " + resp.status + " " + resp.statusText);
		err.noRetry = true;
		throw err;
	    }
	} catch (err) {
	    if (err && err.noRetry) {
		throw err;
	    }
	    if (attempt === maxRetries) {
		throw err;
	    }
	} finally {
	    clearTimeout(timer);
	}
	if (attempt < maxRetries) {
	    const delay = (1000 * Math.pow(2, attempt)) + Math.random() * 500;
	    console.log("Request incomplete, retrying in " + Math.round(delay) + " ms...");
	    await sleep(delay);
	}
    }
    throw new Error("Server did not return a valid response after multiple attempts.");
}

async function calcBand(bandnum) {
    // Check if the band is enabled first.
    var bidx = bandnum - 1;
    //console.log("band " + bandnum + " offset is " + pageGlobals.digOffset_setting_mhz[bidx]);
    if (pageGlobals.digOffset_setting_mhz[bidx] < 0) {
	return;
    }

    var bfreq = pageGlobals.digCentre_sky_mhz[bidx];
    // Make a list of all the zooms in this band.
    var zdetails = getSpecificZooms(bandnum, pageGlobals.generalZoomsRequired);
    var zfreqs = zdetails.zfreqs;
    var znum = zdetails.znum;

    for (var z = 0; z < znum; z++) {
	var reqpack = {
	    'ca06': document.getElementById("data-include-ca06").checked,
	    'configuration' : getSelectedConfig(),
	    'dec': parseInt(document.getElementById("data-declination").value),
	    'ellimit': parseInt(document.getElementById("data-elevation-limit").value),
	    'frequency': bfreq,
	    'ha_min': parseInt(document.getElementById("data-hourangle-limit-min").value),
	    'ha_max': parseInt(document.getElementById("data-hourangle-limit-max").value),
	    'rfi': document.getElementById("data-remove-rfi").checked,
	    'season': getSelectedSeason(),
	    'smoothing': parseInt(document.getElementById("data-continuum-smoothing").value),
	    'subband_channels': parseInt(document.getElementById("mode_continuum_numchan").value) / 15,
	    'weighting': getSelectedWeighting()
	};

	var speczoom = false;
	var zshow = 0;
	if (zfreqs.length > z) {
	    if ("frequency" in zfreqs[z]) {
		reqpack["zoomfreq"] = zfreqs[z].frequency;
		speczoom = true;
	    } // otherwise it's probably a general zoom
	    reqpack["zoom_bandwidth"] = zfreqs[z].bandwidth;
	    reqpack["zoom_channels"] = zfreqs[z].numChans;
	    reqpack["zoom_smoothing"] = zfreqs[z].smoothing;
	    if ("restfreq" in zfreqs[z]) {
		reqpack["restfreq"] = zfreqs[z].restFreq;
	    }
	    zshow = zfreqs[z].zoomNumber;
	} else if (z > 0) {
	    continue;
	}

	var enableSensitivity = document.getElementById("data-calculate-sensitivity").checked;
	var enableIntegration = document.getElementById("data-calculate-integration").checked;
	if (enableSensitivity) {
	    reqpack["integration"] = parseFloat(document.getElementById("data-integration").value);
	} else if (enableIntegration) {
	    reqpack["calculate_time"] = true;
	    reqpack["target"] = parseFloat(document.getElementById("data-sensitivity").value);
	    var ttype = "target_" +
		document.querySelector('input[name="data-sensitivity-mode"]:checked').value;
	    if ((ttype == "target_zoom") && (speczoom == true)) {
		ttype = "target_specific_zoom";
	    } else if ((ttype == "target_zoom") && (zshow == 0)) {
		// No zoom!
		ttype = "target_zoom";
	    }
	    reqpack[ttype] = true;
	    var tunits = "target_" +
		document.querySelector('input[name="data-sensitivity-units"]:checked').value;
	    reqpack[tunits] = true;
	    var tweather = "target_" +
		document.querySelector('input[name="data-sensitivity-weather"]:checked').value;
	    reqpack[tweather] = true;
	}
	
	console.log(reqpack);

	var calckey = "band" + bandnum;
	if (calckey in pageGlobals.currentlyCalculating) {
	    pageGlobals.currentlyCalculating[calckey] += 1;
	} else {
	    pageGlobals.currentlyCalculating[calckey] = 1;
	}
	checkCalculating();
	var calcResponse = await fetch_retry(calcScriptUrl, {
	    method: "POST", body: JSON.stringify(reqpack)
	}, 4, 30000).then(bandFiller(bandnum, zshow, pageGlobals.generalZoomsRequired)).
	    catch(err => {
		pageGlobals.currentlyCalculating[calckey] -= 1;
		checkCalculating();
		showCalculationError(
		    bandnum,
		    (err && err.message) ? err.message : "Calculation request failed."
		);
	    });
    }
}

async function commenceCalculation() {

    // Do some checks first.
    var errorFound = false;
    var errorList = document.getElementById("error_list");
    errorList.replaceChildren();
    var calcResults = document.getElementById("calculation_results");
    //calcResults.replaceChildren();
    var zoomResults = document.getElementById("zoom_body");
    zoomResults.replaceChildren();

    var bandCentreMHz = parseInt(digitisedBandFreqInput.value);
    var bandFound = false;
    Object.keys(bandSkyFreqs_mhz).forEach((band) => {
	if ((bandCentreMHz >= bandSkyFreqs_mhz[band][0]) &&
	    (bandCentreMHz <= bandSkyFreqs_mhz[band][1])) {
	    bandFound = true;
	}
    });
    if (bandFound == false) {
	// The specified frequency is not in range.
	var eli = Object.assign(document.createElement("li"), {
	    innerHTML: "Digitised Band Centre Frequency " + bandCentreMHz +
		" MHz is invalid"
	});
	errorList.appendChild(eli);
	errorFound = true;
    }

    var cmode = getCorrMode();
    if (cmode == null) {
	// The user hasn't selected a correlator mode.
	var eli = Object.assign(document.createElement("li"), {
	    innerHTML: "No correlator mode chosen"
	});
	errorList.appendChild(eli);
	errorFound = true;
    }
    
    if (errorFound == true) {
	document.getElementById("calculation_errors").classList.remove("hidden");
    } else {
	// Check if we have zooms enabled, and/or specific zooms.
	pageGlobals.generalZoomsRequired = false;
	var zdetails;
	if (cmode.zooms.length > 0) {
	    // This correlator mode offers zooms.
	    pageGlobals.generalZoomsRequired = true;
	    // Check for specific zooms.
	    /*zdetails = getSpecificZooms(0, false);
	    if (zdetails.zfreqs.length > 0) {
		pageGlobals.generalZoomsRequired = false;
	    }*/
	}

	// We generate the required table entries for zooms.
	if (cmode.zooms.length > 0) {
	    var ztr = document.createElement("tr");
	    var ztd = Object.assign(document.createElement("td"), {
		colSpan: 5
	    });
	    var sensTitle = "Zoom Sensitivities";
	    if (pageGlobals.generalZoomsRequired == true) {
		sensTitle = "General Zoom Sensitivities";
	    }
	    var zhead = Object.assign(document.createElement("span"), {
		className: "tableDividerLabel", innerHTML: sensTitle
	    });
	    ztd.appendChild(zhead);
	    ztr.appendChild(ztd);
	    zoomResults.appendChild(ztr);
	    if (pageGlobals.generalZoomsRequired == true) {
		zdetails = getSpecificZooms(0, true);
	    }
	    for (var i = 0; i < zdetails.zfreqs.length; i++) {
		ztr = document.createElement("tr");
		ztd = Object.assign(document.createElement("td"), {
		    colSpan: 5
		});
		var ztab = Object.assign(document.createElement("table"), {
		    className: "tableDividerParams"
		});
		ztd.appendChild(ztab);
		var ztabr = document.createElement("tr");
		var ztabh = Object.assign(document.createElement("th"), {
		    innerHTML: "Zoom Number:"
		});
		ztabr.appendChild(ztabh);
		var ztabd = Object.assign(document.createElement("td"), {
		    innerHTML: zdetails.zfreqs[i].zoomNumber
		});
		ztabr.appendChild(ztabd);
		ztab.appendChild(ztabr);
		ztabr = document.createElement("tr");
		ztabh = Object.assign(document.createElement("th"), {
		    innerHTML: "Bandwidth:"
		});
		ztabr.appendChild(ztabh);
		ztabd = Object.assign(document.createElement("td"), {
		    innerHTML: zdetails.zfreqs[i].bandwidth + " MHz"
		});
		ztabr.appendChild(ztabd);
		ztab.appendChild(ztabr);
		ztabr = document.createElement("tr");
		ztabh = Object.assign(document.createElement("th"), {
		    innerHTML: "Number of Channels:"
		});
		ztabr.appendChild(ztabh);
		ztabd = Object.assign(document.createElement("td"), {
		    innerHTML: zdetails.zfreqs[i].numChans
		});
		ztabr.appendChild(ztabd);
		ztab.appendChild(ztabr);
		ztabr = document.createElement("tr");
		ztabh = Object.assign(document.createElement("th"), {
		    innerHTML: "Spectral Resolution:"
		});
		ztabr.appendChild(ztabh);
		ztabd = Object.assign(document.createElement("td"), {
		    id: "zoom" + zdetails.zfreqs[i].zoomNumber + "SpecRes"
		});
		ztabr.appendChild(ztabd);
		ztab.appendChild(ztabr);
		ztr.appendChild(ztd);
		zoomResults.appendChild(ztr);

		ztr = document.createElement("tr");
		var zth = Object.assign(document.createElement("th"), {
		    innerHTML: "Central Frequency"
		});
		ztr.appendChild(zth);
		for (var j = 0; j < 4; j++) {
		    ztd = Object.assign(document.createElement("td"), {
			className: "band" + (j + 1),
			id: "band" + (j + 1) + "zoom" + zdetails.zfreqs[i].zoomNumber +
			    "CentralFreq"
		    });
		    ztr.appendChild(ztd);
		}
		zoomResults.appendChild(ztr);
		ztr = document.createElement("tr");
		var zth = Object.assign(document.createElement("th"), {
		    innerHTML: "Integration Time"
		});
		ztr.appendChild(zth);
		for (var j = 0; j < 4; j++) {
		    ztd = Object.assign(document.createElement("td"), {
			className: "band" + (j + 1),
			id: "band" + (j + 1) + "zoom" + zdetails.zfreqs[i].zoomNumber +
			    "IntegrationTime"
		    });
		    ztr.appendChild(ztd);
		}
		zoomResults.appendChild(ztr);
		ztr = document.createElement("tr");
		var zth = Object.assign(document.createElement("th"), {
		    innerHTML: "Velocity Width"
		});
		ztr.appendChild(zth);
		for (var j = 0; j < 4; j++) {
		    ztd = Object.assign(document.createElement("td"), {
			className: "band" + (j + 1),
			id: "band" + (j + 1) + "zoom" + zdetails.zfreqs[i].zoomNumber +
			    "VelocityWidth"
		    });
		    ztr.appendChild(ztd);
		}
		zoomResults.appendChild(ztr);
		ztr = document.createElement("tr");
		var zth = Object.assign(document.createElement("th"), {
		    innerHTML: "Velocity Resolution"
		});
		ztr.appendChild(zth);
		for (var j = 0; j < 4; j++) {
		    ztd = Object.assign(document.createElement("td"), {
			className: "band" + (j + 1),
			id: "band" + (j + 1) + "zoom" + zdetails.zfreqs[i].zoomNumber +
			    "VelocityRes"
		    });
		    ztr.appendChild(ztd);
		}
		zoomResults.appendChild(ztr);
		ztr = document.createElement("tr");
		var zth = Object.assign(document.createElement("th"), {
		    innerHTML: "Primary Beam FWHM"
		});
		ztr.appendChild(zth);
		for (var j = 0; j < 4; j++) {
		    ztd = Object.assign(document.createElement("td"), {
			className: "band" + (j + 1),
			id: "band" + (j + 1) + "zoom" + zdetails.zfreqs[i].zoomNumber +
			    "PrimaryBeamFWHM"
		    });
		    ztr.appendChild(ztd);
		}
		zoomResults.appendChild(ztr);
		ztr = document.createElement("tr");
		var zth = Object.assign(document.createElement("th"), {
		    innerHTML: "Synthesised Beam FWHM"
		});
		ztr.appendChild(zth);
		for (var j = 0; j < 4; j++) {
		    ztd = Object.assign(document.createElement("td"), {
			className: "band" + (j + 1)
		    });
		    var zspan = Object.assign(document.createElement("span"), {
			id: "band" + (j + 1) + "zoom" + zdetails.zfreqs[i].zoomNumber +
			    "SynthesisedBeamFWHM1"
		    });
		    ztd.appendChild(zspan);
		    var ztn = document.createTextNode(" x ");
		    ztd.appendChild(ztn);
		    zspan = Object.assign(document.createElement("span"), {
			id: "band" + (j + 1) + "zoom" + zdetails.zfreqs[i].zoomNumber +
			    "SynthesisedBeamFWHM2"
		    });
		    ztd.appendChild(zspan);
		    ztr.appendChild(ztd);
		}
		zoomResults.appendChild(ztr);

		// Weather-dependent stuff below.
		ztr = document.createElement("tr");
		var zth = Object.assign(document.createElement("th"), {
		    innerHTML: "System Temperature"
		});
		ztr.appendChild(zth);
		for (var j = 0; j < 4; j++) {
		    for (var k = 0; k < 3; k++) {
			var aclass = "band" + (j + 1) + " " +
			    weatherClasses[k];
			if (k != 1) {
			    aclass += " hidden";
			}
			ztd = Object.assign(document.createElement("td"), {
			    className: aclass,
			    id: "band" + (j + 1) + "zoom" + zdetails.zfreqs[i].zoomNumber +
				"SystemTemperature" + weatherSuffixes[k]
			});
			ztr.appendChild(ztd);
		    }
		}
		zoomResults.appendChild(ztr);

		ztr = document.createElement("tr");
		var zth = Object.assign(document.createElement("th"), {
		    innerHTML: "RMS Noise Level"
		});
		ztr.appendChild(zth);
		for (var j = 0; j < 4; j++) {
		    for (var k = 0; k < 3; k++) {
			var aclass = "band" + (j + 1) + " " +
			    weatherClasses[k];
			if (k != 1) {
			    aclass += " hidden";
			}
			ztd = Object.assign(document.createElement("td"), {
			    className: aclass,
			    id: "band" + (j + 1) + "zoom" + zdetails.zfreqs[i].zoomNumber +
				"SpectralRMS" + weatherSuffixes[k]
			});
			ztr.appendChild(ztd);
		    }
		}
		zoomResults.appendChild(ztr);

		ztr = document.createElement("tr");
		var zth = Object.assign(document.createElement("th"), {
		    innerHTML: "Brightness Temperature Sensitivity"
		});
		ztr.appendChild(zth);
		for (var j = 0; j < 4; j++) {
		    for (var k = 0; k < 3; k++) {
			var aclass = "band" + (j + 1) + " " +
			    weatherClasses[k];
			if (k != 1) {
			    aclass += " hidden";
			}
			ztd = Object.assign(document.createElement("td"), {
			    className: aclass,
			    id: "band" + (j + 1) + "zoom" + zdetails.zfreqs[i].zoomNumber +
				"SpectralBTS" + weatherSuffixes[k]
			});
			ztr.appendChild(ztd);
		    }
		}
		zoomResults.appendChild(ztr);
		
	    }
	}
	
	// We now do the calculation sequentially per band to avoid overloading the CGI server.
	document.getElementById("calculation_errors").classList.add("hidden");
	for (var i = 1; i <= 4; i++) {
	    await calcBand(i);
	}
    }

    // Scroll down.
    calcResults.scrollIntoView();
}
document.getElementById("proceed_calculate").addEventListener("click", commenceCalculation);

// END CALCULATION CODE
