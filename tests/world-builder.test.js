import test from "node:test";
import assert from "node:assert/strict";
import { brushFalloff, snapCoordinate } from "../preview/world-builder-tools.js";
test("brush falloff is zero at and outside the radius",()=>{assert.equal(brushFalloff(10,10),0);assert.equal(brushFalloff(11,10),0);});
test("brush falloff supports linear, sharp and smooth curves",()=>{assert.equal(brushFalloff(0,10,"linear"),1);assert.equal(brushFalloff(5,10,"linear"),.5);assert.equal(brushFalloff(5,10,"sharp"),.25);assert.equal(brushFalloff(5,10,"smooth"),.5);});
test("grid snapping supports 0.5m, 1m and 5m increments",()=>{assert.equal(snapCoordinate(1.24,.5),1);assert.equal(snapCoordinate(1.76,.5),2);assert.equal(snapCoordinate(1.6,1),2);assert.equal(snapCoordinate(7.4,5),5);});
test("grid snapping rejects unsupported increments",()=>{assert.throws(()=>snapCoordinate(1,2),RangeError);});
