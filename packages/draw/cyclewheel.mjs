/*
cyclewheel.mjs - Circular cycle visualization for Strudel patterns
Copyright (C) 2025 Strudel contributors
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU Affero General Public License for more details. You should have received a copy of the GNU Affero General Public License along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { Pattern } from '@strudel/core';
import { getDrawContext, getTheme } from './draw.mjs';

// Generate color for a segment based on its sample/value using HEX (not HSL!)
function getSegmentColor(hap) {
  let { value } = hap;
  let key = '';

  if (typeof value === 'object') {
    key = value.s || value.note || value.n || JSON.stringify(value);
  } else {
    key = String(value);
  }

  // Simple hash function
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = key.charCodeAt(i) + ((hash << 5) - hash);
    hash = hash & hash; // Convert to 32bit integer
  }

  // Generate pleasant colors with good saturation and lightness
  const hue = Math.abs(hash % 360);
  const saturation = 65 + (Math.abs(hash >> 8) % 20); // 65-85%
  const lightness = 55 + (Math.abs(hash >> 16) % 15); // 55-70%

  // Convert HSL to HEX so we can add alpha properly
  return hslToHex(hue, saturation, lightness);
}

// Convert HSL to HEX
function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;

  if (0 <= h && h < 60) {
    r = c; g = x; b = 0;
  } else if (60 <= h && h < 120) {
    r = x; g = c; b = 0;
  } else if (120 <= h && h < 180) {
    r = 0; g = c; b = x;
  } else if (180 <= h && h < 240) {
    r = 0; g = x; b = c;
  } else if (240 <= h && h < 300) {
    r = x; g = 0; b = c;
  } else if (300 <= h && h < 360) {
    r = c; g = 0; b = x;
  }

  const toHex = (n) => {
    const hex = Math.round((n + m) * 255).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// Get contrast color for text (black or white)
function getContrastColor(backgroundColor) {
  // Parse color to RGB
  let r, g, b;
  if (backgroundColor.startsWith('#')) {
    const hex = backgroundColor.slice(1);
    // Use slice instead of deprecated substr
    r = parseInt(hex.slice(0, 2), 16);
    g = parseInt(hex.slice(2, 4), 16);
    b = parseInt(hex.slice(4, 6), 16);
  } else if (backgroundColor.startsWith('hsl')) {
    // For HSL, use simple rule based on lightness
    const match = backgroundColor.match(/hsl\([\d.]+,\s*[\d.]+%,\s*([\d.]+)%\)/);
    const lightness = match ? parseFloat(match[1]) : 50;
    return lightness > 50 ? '#000' : '#fff';
  } else {
    return '#fff'; // default
  }

  // Calculate luminance
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? '#000' : '#fff';
}

// Add alpha channel to hex color (handles both #RGB and #RRGGBB formats)
function addAlphaToHex(hexColor, alpha = 'BB') {
  if (!hexColor || !hexColor.startsWith('#')) {
    return hexColor;
  }

  const hex = hexColor.slice(1);
  // Remove existing alpha if present (8 chars = RRGGBBAA)
  const rgbOnly = hex.length === 8 ? hex.slice(0, 6) : hex;

  // Ensure we have exactly 6 chars (#RRGGBB format)
  if (rgbOnly.length === 6) {
    return `#${rgbOnly}${alpha}`;
  }

  // Return original if format is unexpected
  return hexColor;
}

// Convert hex color to rgba with custom opacity (0-1)
function hexToRgba(hexColor, opacity = 1.0) {
  if (!hexColor || !hexColor.startsWith('#')) {
    return hexColor;
  }

  const hex = hexColor.slice(1);
  // Remove existing alpha if present
  const rgbOnly = hex.length === 8 ? hex.slice(0, 6) : hex;

  if (rgbOnly.length === 6) {
    const r = parseInt(rgbOnly.slice(0, 2), 16);
    const g = parseInt(rgbOnly.slice(2, 4), 16);
    const b = parseInt(rgbOnly.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  }

  return hexColor;
}

export function getCycleWheelPainter(options = {}) {
  let {
    radiusRatio = 0.8,
    innerRatio = 0.3,
    showLabels = true,
    showPlayhead = true,
    backgroundColor = 'transparent',
    playheadColor = 'rgba(0, 0, 0, 0.4)',
    playheadWidth = 3,
    centerColor = '#1a1a1a',
    borderColor = '#333',
    borderWidth = 1,
    mode = 'monochrome',  // 'monochrome' or 'auto'
    reverseRings = false,
    fadeTime = 0,  // Fade duration in seconds (0 = no fade)
    upcomingOpacity = 0.3,  // Opacity for not-yet-played events
    activeOpacity = 1.0,    // Opacity for currently playing events
    pastOpacity = 0.5,      // Opacity for already-played events (if no fade)
    id,
  } = options;

  // Cache to store all events of the current cycle
  let cycleCache = new Map(); // key: cycle number, value: array of haps

  const painter = (ctx, time, haps, drawTime) => {
    if (!ctx || !ctx.canvas) return;

    // Filter by tag if id is provided
    if (id) {
      haps = haps.filter((hap) => hap.hasTag(id));
    }

    const canvas = ctx.canvas;
    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const outerRadius = Math.min(width, height) / 2 * radiusRatio;
    const innerRadius = outerRadius * innerRatio;

    // Clear the canvas
    if (backgroundColor !== 'transparent') {
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.clearRect(0, 0, width, height);
    }

    // Get events for the current cycle
    const cycleStart = Math.floor(time);
    const cycleEnd = cycleStart + 1;
    const cycleTime = time - cycleStart; // Position within cycle (0-1)

    // Clear old cycles from cache (keep only current and previous cycle)
    for (let [cycle] of cycleCache) {
      if (cycle < cycleStart - 1) {
        cycleCache.delete(cycle);
      }
    }

    // Initialize cache for current cycle if needed
    if (!cycleCache.has(cycleStart)) {
      cycleCache.set(cycleStart, []);
    }

    // Add new haps from current frame to cache
    haps.forEach(hap => {
      const hapStart = hap.whole.begin.valueOf();
      // Only cache events that start within this cycle
      if (hapStart >= cycleStart && hapStart < cycleEnd) {
        const cache = cycleCache.get(cycleStart);
        // Avoid duplicates by checking if hap already exists
        const exists = cache.some(cachedHap =>
          cachedHap.whole.begin.valueOf() === hapStart &&
          cachedHap.whole.end.valueOf() === hap.whole.end.valueOf() &&
          JSON.stringify(cachedHap.value) === JSON.stringify(hap.value)
        );
        if (!exists) {
          cache.push(hap);
        }
      }
    });

    // Use cached haps for the current cycle
    const cycleHaps = cycleCache.get(cycleStart) || [];

    // Sort haps by start time
    const sortedHaps = cycleHaps.sort((a, b) =>
      a.whole.begin.valueOf() - b.whole.begin.valueOf()
    );

    // Detect overlapping events and assign layers
    const hapsWithLayers = sortedHaps
      .map(hap => {
        const hapStart = hap.whole.begin.valueOf();
        // Use whole.end for visual duration (not endClipped which is for audio)
        const hapEnd = hap.whole.end.valueOf();

        // Calculate start and end within the cycle (0-1)
        // Clamp to cycle boundaries
        const start = Math.max(0, Math.min(1, hapStart - cycleStart));
        const end = Math.max(0, Math.min(1, hapEnd - cycleStart));

        return {
          hap,
          start,
          end,
          layer: 0
        };
      })
      .filter(({ start, end }) => end > start); // Only keep events with visible duration

    // Assign layers to overlapping events
    for (let i = 0; i < hapsWithLayers.length; i++) {
      const current = hapsWithLayers[i];
      const overlapping = [];

      for (let j = 0; j < hapsWithLayers.length; j++) {
        if (i === j) continue;
        const other = hapsWithLayers[j];

        // Check if events overlap
        if (current.start < other.end && current.end > other.start) {
          overlapping.push(other);
        }
      }

      // Find first available layer
      if (overlapping.length > 0) {
        const usedLayers = overlapping.map(h => h.layer);
        let layer = 0;
        while (usedLayers.includes(layer)) {
          layer++;
        }
        current.layer = layer;
      }
    }

    // Calculate total number of layers
    const maxLayer = Math.max(...hapsWithLayers.map(h => h.layer), 0);
    const numLayers = maxLayer + 1;

    // Draw cycle sections with layers
    hapsWithLayers.forEach(({ hap, start, end, layer }) => {
      const startAngle = (start * 2 * Math.PI) - Math.PI / 2;
      const endAngle = (end * 2 * Math.PI) - Math.PI / 2;

      // Determine event state: upcoming, active, or past
      const hapStart = hap.whole.begin.valueOf();
      const hapEnd = hap.endClipped || hap.whole.end.valueOf();
      const isUpcoming = hapStart > time;
      const isActive = hapStart <= time && hapEnd > time;
      const isPast = hapEnd <= time;

      // Calculate opacity based on state
      let opacity;
      if (isUpcoming) {
        opacity = upcomingOpacity;
      } else if (isActive) {
        opacity = activeOpacity;
      } else if (isPast) {
        // Apply fade effect if enabled
        if (fadeTime > 0) {
          const timeSinceEnd = time - hapEnd;
          const fadeProgress = Math.min(timeSinceEnd / fadeTime, 1.0);
          // Fade from pastOpacity to 0
          opacity = pastOpacity * (1 - fadeProgress);
        } else {
          opacity = pastOpacity;
        }
      }

      // Get base color based on mode
      let baseColor, textColor;

      if (mode === 'monochrome') {
        // Monochrome: white base color
        baseColor = '#ffffff';
        textColor = opacity > 0.5 ? '#000' : '#ddd';
      } else if (mode === 'auto') {
        // Auto: use HSL-based colors for automatic coloring
        baseColor = hap.value?.color || getSegmentColor(hap);
        textColor = getContrastColor(baseColor);
      }

      // Apply opacity to color
      const color = hexToRgba(baseColor, opacity);

      // Calculate ring dimensions for this layer
      const ringThickness = (outerRadius - innerRadius) / numLayers;

      // Reverse layer order if reverseRings = true
      const actualLayer = reverseRings ? (numLayers - 1 - layer) : layer;
      const layerInnerRadius = innerRadius + (actualLayer * ringThickness);
      const layerOuterRadius = layerInnerRadius + ringThickness;

      // Draw the section as an arc segment (not a pie slice)
      ctx.beginPath();
      ctx.arc(centerX, centerY, layerOuterRadius, startAngle, endAngle);
      ctx.arc(centerX, centerY, layerInnerRadius, endAngle, startAngle, true);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = borderWidth;
      ctx.stroke();

      // Draw labels
      if (showLabels && (end - start) > 0.05) { // Only show label if section is large enough
        const midAngle = (startAngle + endAngle) / 2;
        const labelRadius = (layerOuterRadius + layerInnerRadius) / 2;
        const labelX = centerX + Math.cos(midAngle) * labelRadius;
        const labelY = centerY + Math.sin(midAngle) * labelRadius;

        // Use contrasted text color - same size always to avoid border jumping
        ctx.fillStyle = textColor;
        ctx.font = '12px sans-serif'; // Same size for active and inactive
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Get value to display
        let displayValue = hap.value;
        if (typeof displayValue === 'object') {
          displayValue = displayValue.s || displayValue.note || displayValue.n || JSON.stringify(displayValue);
        }
        displayValue = String(displayValue).substring(0, 10); // Limit length

        ctx.fillText(displayValue, labelX, labelY);
      }

      // Draw division lines between sections
      ctx.beginPath();
      ctx.moveTo(
        centerX + Math.cos(endAngle) * layerInnerRadius,
        centerY + Math.sin(endAngle) * layerInnerRadius
      );
      ctx.lineTo(
        centerX + Math.cos(endAngle) * layerOuterRadius,
        centerY + Math.sin(endAngle) * layerOuterRadius
      );
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = borderWidth;
      ctx.stroke();
    });

    // Draw inner circle (donut hole)
    ctx.beginPath();
    ctx.arc(centerX, centerY, innerRadius, 0, 2 * Math.PI);
    ctx.fillStyle = centerColor;
    ctx.fill();

    // Draw playhead (rotating ray)
    if (showPlayhead) {
      const currentAngle = (cycleTime * 2 * Math.PI) - Math.PI / 2;

      // Main ray with shadow for visibility
      ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(
        centerX + Math.cos(currentAngle) * outerRadius,
        centerY + Math.sin(currentAngle) * outerRadius
      );
      ctx.strokeStyle = playheadColor;
      ctx.lineWidth = playheadWidth;
      ctx.stroke();

      // Reset shadow
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      // Dot at the end
      ctx.beginPath();
      ctx.arc(
        centerX + Math.cos(currentAngle) * outerRadius,
        centerY + Math.sin(currentAngle) * outerRadius,
        6,
        0,
        2 * Math.PI
      );
      ctx.fillStyle = playheadColor;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Draw center dot
    ctx.beginPath();
    ctx.arc(centerX, centerY, 10, 0, 2 * Math.PI);
    ctx.fillStyle = playheadColor;
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = borderWidth;
    ctx.stroke();

    // If no events, show message
    if (hapsWithLayers.length === 0) {
      ctx.fillStyle = '#888';
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No events in cycle', centerX, centerY);
    }
  };

  // Tag the painter with its visualization type for cockpit mode
  painter.vizType = 'cyclewheel';
  return painter;
}

/**
 * Visualizes a pattern as a circular "cycle wheel" showing event distribution within a cycle.
 * All events in the cycle remain visible throughout with different opacity levels.
 * Stacked patterns create concentric rings. Similar to spiral but circular.
 *
 * @name cyclewheel
 * @synonyms circleview
 * @param {Object} options - Configuration options
 * @param {number} radiusRatio - Wheel size relative to canvas (default: 0.8)
 * @param {number} innerRatio - Inner circle size for donut effect (default: 0.3)
 * @param {boolean} showLabels - Display event labels (default: true)
 * @param {boolean} showPlayhead - Show rotating playhead (default: true)
 * @param {string} backgroundColor - Background color (default: 'transparent')
 * @param {string} playheadColor - Playhead color (default: 'rgba(0,0,0,0.4)')
 * @param {number} playheadWidth - Playhead line width (default: 3)
 * @param {string} mode - Color mode: 'monochrome' (white), 'auto' (auto-colored by sample) (default: 'monochrome')
 * @param {boolean} reverseRings - Reverse ring order: false = line 1 inner, true = line 1 outer (default: false)
 * @param {number} fadeTime - Fade duration in seconds for past events (0 = no fade, default: 0)
 * @param {number} upcomingOpacity - Opacity for not-yet-played events (default: 0.3)
 * @param {number} activeOpacity - Opacity for currently playing events (default: 1.0)
 * @param {number} pastOpacity - Opacity for already-played events when no fade (default: 0.5)
 * @param {string} id - Filter events by tag
 * @example
 * s("bd hh*3 sd hh").cyclewheel()
 *
 * @example
 * s("bd sd hh cp").cyclewheel({mode:'auto'})
 *
 * @example
 * s("bd sd hh cp").cyclewheel({mode:'auto',fadeTime:0.5})
 *
 * @example
 * s("bd hh sd hh").cyclewheel({upcomingOpacity:0.2,activeOpacity:1.0,pastOpacity:0.6})
 *
 * @example
 * stack(
 *   s("bd!4").color("#FF6B9D"),
 *   s("hh!8").color("#4ECDC4")
 * ).cyclewheel({mode:'auto',fadeTime:1})
 *
 * @example
 * stack(
 *   s("bd!4"),
 *   s("~ sd ~ sd"),
 *   s("hh*8")
 * ).cyclewheel({mode:'auto',reverseRings:true,fadeTime:0.3})
 */
Pattern.prototype.cyclewheel = function (options = {}) {
  return this.onPaint(getCycleWheelPainter(options));
};

// Alias
Pattern.prototype.circleview = Pattern.prototype.cyclewheel;
