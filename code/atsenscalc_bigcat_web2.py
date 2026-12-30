#!/usr/bin/env python3
#
######################################################################
# The ATCA Sensitivity Calculator
# Web service master handler.
# Copyright 2015 Jamie Stevens, CSIRO
#
# This file is part of the ATCA Sensitivity Calculator.
#
# The ATCA Sensitivity Calculator is free software: you can
# redistribute it and/or modify it under the terms of the GNU
# General Public License as published by the Free Software
# Foundation, either version 3 of the License, or (at your
# option) any later version.
#
# The ATCA Sensitivity Calculator is distributed in the hope
# that it will be useful, but WITHOUT ANY WARRANTY; without
# even the implied warranty of MERCHANTABILITY or FITNESS
# FOR A PARTICULAR PURPOSE.  See the GNU General Public License
# for more details.
#
# You should have received a copy of the GNU General Public License
# along with the ATCA Sensitivity Calculator.
# If not, see <http://www.gnu.org/licenses/>.

import random
import json
import os
import socket
if (socket.gethostname() == 'namoi'):
    # Need to setup the matplotlib area.
    os.environ['HOME'] = '/var/www/vhosts/www.narrabri.atnf.csiro.au/writeable/cgi-bin/obstools'
import matplotlib
# This line is needed since we run matplotlib without an X-server.
matplotlib.use('Agg')
import atsenscalc_bigcat_main as sens
import sys

# Set up a structure that can be used like the args in the argparse library.
class Struct:
    def __init__(self, **entries):
        self.__dict__.update(entries)
    def __iter__(self):
        return iter(self.__dict__.items())

MAX_REQUEST_BYTES = 65536

def _reject_non_finite(token):
    raise ValueError("Non-finite JSON constant not allowed: %s" % token)

def _emit_error(message):
    sys.stdout.write("Content-type: text/json\r\n\r\n")
    sys.stdout.write(json.dumps({"error": message}) + "\n")
    sys.stdout.flush()
    sys.exit(-1)

if __name__ == "__main__":
    # Get the form values with size and JSON validation.
    try:
        content_length = int(os.environ.get("CONTENT_LENGTH", 0))
    except ValueError:
        _emit_error("Invalid Content-Length header.")
    if content_length < 0 or content_length > MAX_REQUEST_BYTES:
        _emit_error("Request body too large or invalid.")
    raw_body = sys.stdin.read(content_length)
    try:
        form = json.loads(raw_body, parse_constant=_reject_non_finite)
    except ValueError:
        _emit_error("Invalid JSON request body.")
    if not isinstance(form, dict):
        _emit_error("JSON request body must be an object.")

    # Set up the temporary argument dictionary. This is done in the same
    # order as in the command line version of the calculator.
    fargs = {}
    
    # Include CA06 for the calculations.
    if "ca06" in form and form['ca06']:
        fargs['ca06'] = True
    else:
        fargs['ca06'] = False

    # The hour angle limit to use (decimal hours).
    # Default 6.
    if ("halimit" in form):
        fargs['halimit'] = float(form['halimit'])
    else:
        fargs['halimit'] = 6.0

    # The number of channels per subband for the spectral output.
    if ("subband_channels" in form):
        fargs['subband_channels'] = int(form['subband_channels'])
    else:
        fargs['subband_channels'] = 128

    # The number of subbands that make up the window.
    if ("number_subbands" in form):
        fargs['number_subbands'] = int(form['number_subbands'])
    else:
        fargs['number_subbands'] = 15
        
    # The array configuration [ "6000", "6km", "3000", "3km", "1500", "1.5km",
    #                           "750", "750m", "367", "EW352", "EW367", "EW352/367",
    #                           "h214", "H214", "h168", "H168", "h75", "H75" ]
    # Default "6000".
    if ("configuration" in form):
        fargs['configuration'] = form['configuration']
    else:
        fargs['configuration'] = "6000"

    # The calculator will determine the time required to reach the
    # target sensitivity.
    fargs['calculate_time'] = bool(form.get("calculate_time"))
    
    # The declination of the source (decimal degrees).
    # Default -30.
    if ("dec" in form):
        fargs['dec'] = float(form['dec'])
    else:
        fargs['dec'] = -30.0

    # The elevation limit to use (decimal degrees).
    # Default 12.
    if ("ellimit" in form):
        fargs['ellimit'] = float(form['ellimit'])
    else:
        fargs['ellimit'] = 12.0

    # The number of edge channels to flag.
    # Default 0.
    if ("edge" in form):
        fargs['edge'] = int(form['edge'])
    else:
        fargs['edge'] = 0

    # The central frequency of the observations (MHz).
    if ("frequency" in form):
        fargs['frequency'] = float(form['frequency'])

    # The minimum frequency spacing between atmospheric corrections (MHz).
    # Default 50.
    if ("per_freq" in form):
        fargs['per_freq'] = float(form['per_freq'])
    else:
        fargs['per_freq'] = 50.0

    # The lowest hour angle observed (decimal hours).
    if ("ha_min" in form):
        fargs['ha_min'] = float(form['ha_min'])

    # The highest hour angle observed (decimal hours).
    if ("ha_max" in form):
        fargs['ha_max'] = float(form['ha_max'])

    # The middle hour angle observed (decimal hours).
    # Default 0.
    if ("ha_middle" in form):
        fargs['ha_middle'] = float(form['ha_middle'])
    else:
        fargs['ha_middle'] = 0.0

    # The name of the PNG file to output the RMS v frequency spectrum to
    # (no extension).
    # Default is a random string appended to "rms_spectrum_".
    fargs['output'] = "rms_plots/rms_spectrum"
    for i in range(0, 7):
        fargs['output'] += ("_%d" % random.randint(0, 99))
    fargs['output'] += ".png"

    # The number of calculations of atmosphere made per hour.
    # Default 5.
    if ("per_ha" in form):
        fargs['per_ha'] = float(form['per_ha'])
    else:
        fargs['per_ha'] = 5.0

    # Do not output progress messages.
    # Default true (because we run on the server).
    fargs['quiet'] = True

    # Use this rest frequency to calculate the velocity parameters (GHz).
    if ("restfreq" in form):
        fargs['restfreq'] = float(form['restfreq'])

    # Flag known RFI-affected regions of the continuum spectrum.
    fargs['rfi'] = bool(form.get("rfi"))

    # The number of continuum spectral channels to bin together in the
    # output.
    # Default 1.
    if ("smoothing" in form):
        fargs['smoothing'] = int(form['smoothing'])
    else:
        fargs['smoothing'] = 1

    # The conditions to assume for weather dependence
    # [ "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
    #   "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
    #   "SUMMER", "AUTUMN", "WINTER", "SPRING",
    #   "APRS", "OCTS", "ANNUAL" ]
    # Default "ANNUAL".
    if ("season" in form):
        fargs['season'] = form['season']
    else:
        fargs['season'] = "ANNUAL"

    # The amount of on-source integration time (min).
    # Default 720.
    if ("integration" in form):
        fargs['integration'] = float(form['integration'])
    else:
        fargs['integration'] = 720.0

    # The target sensitivity to reach.
    # Default 0.
    if ("target" in form):
        fargs['target'] = float(form['target'])
    else:
        fargs['target'] = 0.0

    # The target sensitivity is for the continuum image.
    fargs['target_continuum'] = bool(form.get("target_continuum"))

    # The target sensitivity is for the spectral RMS in the continuum band.
    fargs['target_spectral'] = bool(form.get("target_spectral"))

    # The target sensitivity is for the spectral RMS in a typical zoom band.
    fargs['target_zoom'] = bool(form.get("target_zoom"))

    # The target sensitivity is for the spectral RMS in the specific zoom band.
    fargs['target_specific_zoom'] = bool(form.get("target_specific_zoom"))

    # The target sensitivity is specified as a flux density in mJy.
    fargs['target_flux_density'] = bool(form.get("target_flux_density"))

    # The target sensitivity is specified as a brightness temperature in mK.
    fargs['target_brightness_temperature'] = bool(form.get("target_brightness_temperature"))

    # The target sensitivity is to be obtained in the best weather conditions.
    fargs['target_best'] = bool(form.get("target_best"))
    
    # The target sensitivity is to be obtained in typical weather conditions.
    fargs['target_typical'] = bool(form.get("target_typical"))

    # The target sensitivity is to be obtained in the worst weather conditions.
    fargs['target_worst'] = bool(form.get("target_worst"))

    # The image weighting scheme [ "R2", "R1", "R0", "R-1", "R-2" ].
    # Default "R2".
    if ("weighting" in form):
        fargs['weighting'] = form['weighting']
    else:
        fargs['weighting'] = "R2"

    # The number of concatenated zoom bands to use for the specific zoom.
    # Default 1.
    if ("zoom_bandwidth" in form):
        fargs['zoom_bandwidth'] = float(form['zoom_bandwidth'])
    else:
        fargs['zoom_bandwidth'] = 1.0

    # The number of channels in a zoom, before smoothing.
    if ("zoom_channels" in form):
        fargs['zoom_channels'] = int(form['zoom_channels'])
    else:
        fargs['zoom_channels'] = 2048
        
    # The number of zoom spectral channels to bin together in the output.
    # Default 1.
    if ("zoom_smoothing" in form):
        fargs['zoom_smoothing'] = int(form['zoom_smoothing'])
    else:
        fargs['zoom_smoothing'] = 1

    # A specific zoom frequency to calculate parameters for.
    if ("zoomfreq" in form):
        fargs['zoomfreq'] = float(form['zoomfreq'])

    fargs['human_readable'] = False

    # The location to write the plots.
    fargs['plot_location'] = "/var/www/vhosts/www.narrabri.atnf.csiro.au/writeable/cgi-bin/obstools"
    
    # Start the JSON output.
    sys.stdout.write("Content-type: text/json\r\n\r\n")
    sys.stdout.flush()

    # Make the args object.
    args = Struct(**fargs)
    
    # Call the main routine.
    sens.main(args)
