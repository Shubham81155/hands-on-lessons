/* Loads Three.js for the physics lessons and hands it to their scripts as window.THREE. Deferred scripts run after this one.
   Slides that have not moved to the realistic path (stage.js) were lit before Three.js managed colour, so colour
   management stays off here and stage.js converts colours itself. */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

T.ColorManagement.enabled = false;
// Lights that fade slower than nature (decay under 1.5) keep the falloff the older slides were tuned with.
const chunk = T.ShaderChunk, from = 'float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );';
if (!chunk.lights_pars_begin.includes(from)) console.warn('real/three.js: the light falloff has changed in this version of Three.js');
chunk.lights_pars_begin = chunk.lights_pars_begin.replace(from, 'if ( decayExponent < 1.5 && cutoffDistance > 0.0 ) return pow( saturate( 1.0 - lightDistance / cutoffDistance ), decayExponent );\n' + from);
// Shiny materials used to ignore ambient and hemisphere light. Newer versions reflect it, which bleaches metal.
const sky = 'radiance += getHemisphereLightRadiance( hemisphereLights[ i ], radianceVec, roughness );';
if (!chunk.lights_pars_begin.includes(sky)) console.warn('real/three.js: hemisphere reflections have changed in this version of Three.js');
chunk.lights_pars_begin = chunk.lights_pars_begin.replace(sky, '');

window.THREE = { ...T, GLTFLoader, DRACOLoader, HDRLoader };
