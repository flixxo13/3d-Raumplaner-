// @ts-nocheck
// Erzeugt aus project.schema.json mit „npm run schema“. Nicht von Hand ändern.
"use strict";
export const validate = validate10;
export default validate10;
const schema11 = {"$schema":"http://json-schema.org/draft-07/schema#","title":"Datenvertrag v1","type":"object","additionalProperties":false,"required":["schemaVersion","rooms","items","layouts"],"properties":{"schemaVersion":{"const":1},"rooms":{"type":"object","minProperties":1,"maxProperties":20,"additionalProperties":false,"patternProperties":{"^[A-Za-z][A-Za-z0-9_-]{0,39}$":{"$ref":"#/definitions/room"}}},"items":{"type":"object","minProperties":1,"maxProperties":500,"additionalProperties":false,"patternProperties":{"^[A-Za-z][A-Za-z0-9_-]{0,39}$":{"$ref":"#/definitions/item"}}},"layouts":{"type":"object","maxProperties":50,"additionalProperties":false,"patternProperties":{"^[A-Za-z][A-Za-z0-9_-]{0,39}$":{"$ref":"#/definitions/layout"}}}},"definitions":{"source":{"enum":["measured","spec","estimated"]},"length":{"type":"object","additionalProperties":false,"required":["cm","src"],"properties":{"cm":{"type":"number","minimum":1,"maximum":5000},"src":{"$ref":"#/definitions/source"}}},"knee":{"type":"object","additionalProperties":false,"required":["cm","src"],"properties":{"cm":{"type":"number","minimum":0,"maximum":5000},"src":{"$ref":"#/definitions/source"}}},"angle":{"type":"object","additionalProperties":false,"required":["deg","src"],"properties":{"deg":{"type":"number","minimum":1,"maximum":89},"src":{"$ref":"#/definitions/source"}}},"coordinate":{"type":"number","minimum":-5000,"maximum":5000},"direction":{"type":"number","minimum":0,"exclusiveMaximum":360},"room":{"type":"object","additionalProperties":false,"required":["height","slopes","openings"],"properties":{"height":{"$ref":"#/definitions/length"},"outline":{"type":"array","minItems":3,"maxItems":100,"items":{"type":"array","minItems":2,"maxItems":2,"items":{"$ref":"#/definitions/coordinate"}}},"northDeg":{"$ref":"#/definitions/direction"},"slopes":{"type":"array","maxItems":100,"items":{"type":"object","additionalProperties":false,"required":["wall","knee","angle"],"properties":{"wall":{"type":"integer","minimum":0,"maximum":99},"knee":{"$ref":"#/definitions/knee"},"angle":{"$ref":"#/definitions/angle"}}}},"openings":{"type":"array","maxItems":0}}},"item":{"type":"object","additionalProperties":false,"required":["name","d","h","assembled"],"properties":{"name":{"type":"string","minLength":1,"maxLength":100},"w":{"$ref":"#/definitions/length"},"d":{"$ref":"#/definitions/length"},"h":{"$ref":"#/definitions/length"},"assembled":{"enum":["lying","standing"]},"assemblyHeight":{"$ref":"#/definitions/length"}}},"layout":{"type":"object","additionalProperties":false,"required":["roomId","placements"],"properties":{"roomId":{"type":"string"},"placements":{"type":"array","maxItems":500,"items":{"type":"object","additionalProperties":false,"required":["itemId","x","y","z","rot"],"properties":{"itemId":{"type":"string"},"x":{"$ref":"#/definitions/coordinate"},"y":{"$ref":"#/definitions/coordinate"},"z":{"type":"number","minimum":0,"maximum":5000},"rot":{"$ref":"#/definitions/direction"}}}}}}}};
const pattern0 = new RegExp("^[A-Za-z][A-Za-z0-9_-]{0,39}$", "u");
const schema12 = {"type":"object","additionalProperties":false,"required":["height","slopes","openings"],"properties":{"height":{"$ref":"#/definitions/length"},"outline":{"type":"array","minItems":3,"maxItems":100,"items":{"type":"array","minItems":2,"maxItems":2,"items":{"$ref":"#/definitions/coordinate"}}},"northDeg":{"$ref":"#/definitions/direction"},"slopes":{"type":"array","maxItems":100,"items":{"type":"object","additionalProperties":false,"required":["wall","knee","angle"],"properties":{"wall":{"type":"integer","minimum":0,"maximum":99},"knee":{"$ref":"#/definitions/knee"},"angle":{"$ref":"#/definitions/angle"}}}},"openings":{"type":"array","maxItems":0}}};
const schema15 = {"type":"number","minimum":-5000,"maximum":5000};
const schema16 = {"type":"number","minimum":0,"exclusiveMaximum":360};
const schema13 = {"type":"object","additionalProperties":false,"required":["cm","src"],"properties":{"cm":{"type":"number","minimum":1,"maximum":5000},"src":{"$ref":"#/definitions/source"}}};
const schema14 = {"enum":["measured","spec","estimated"]};

function validate12(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(errors === 0){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if(((data.cm === undefined) && (missing0 = "cm")) || ((data.src === undefined) && (missing0 = "src"))){
validate12.errors = [{instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: missing0},message:"must have required property '"+missing0+"'"}];
return false;
}
else {
const _errs1 = errors;
for(const key0 in data){
if(!((key0 === "cm") || (key0 === "src"))){
validate12.errors = [{instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs1 === errors){
if(data.cm !== undefined){
let data0 = data.cm;
const _errs2 = errors;
if(errors === _errs2){
if((typeof data0 == "number") && (isFinite(data0))){
if(data0 > 5000 || isNaN(data0)){
validate12.errors = [{instancePath:instancePath+"/cm",schemaPath:"#/properties/cm/maximum",keyword:"maximum",params:{comparison: "<=", limit: 5000},message:"must be <= 5000"}];
return false;
}
else {
if(data0 < 1 || isNaN(data0)){
validate12.errors = [{instancePath:instancePath+"/cm",schemaPath:"#/properties/cm/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"}];
return false;
}
}
}
else {
validate12.errors = [{instancePath:instancePath+"/cm",schemaPath:"#/properties/cm/type",keyword:"type",params:{type: "number"},message:"must be number"}];
return false;
}
}
var valid0 = _errs2 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.src !== undefined){
let data1 = data.src;
const _errs4 = errors;
if(!(((data1 === "measured") || (data1 === "spec")) || (data1 === "estimated"))){
validate12.errors = [{instancePath:instancePath+"/src",schemaPath:"#/definitions/source/enum",keyword:"enum",params:{allowedValues: schema14.enum},message:"must be equal to one of the allowed values"}];
return false;
}
var valid0 = _errs4 === errors;
}
else {
var valid0 = true;
}
}
}
}
}
else {
validate12.errors = [{instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
validate12.errors = vErrors;
return errors === 0;
}

const schema17 = {"type":"object","additionalProperties":false,"required":["cm","src"],"properties":{"cm":{"type":"number","minimum":0,"maximum":5000},"src":{"$ref":"#/definitions/source"}}};

function validate14(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(errors === 0){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if(((data.cm === undefined) && (missing0 = "cm")) || ((data.src === undefined) && (missing0 = "src"))){
validate14.errors = [{instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: missing0},message:"must have required property '"+missing0+"'"}];
return false;
}
else {
const _errs1 = errors;
for(const key0 in data){
if(!((key0 === "cm") || (key0 === "src"))){
validate14.errors = [{instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs1 === errors){
if(data.cm !== undefined){
let data0 = data.cm;
const _errs2 = errors;
if(errors === _errs2){
if((typeof data0 == "number") && (isFinite(data0))){
if(data0 > 5000 || isNaN(data0)){
validate14.errors = [{instancePath:instancePath+"/cm",schemaPath:"#/properties/cm/maximum",keyword:"maximum",params:{comparison: "<=", limit: 5000},message:"must be <= 5000"}];
return false;
}
else {
if(data0 < 0 || isNaN(data0)){
validate14.errors = [{instancePath:instancePath+"/cm",schemaPath:"#/properties/cm/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"}];
return false;
}
}
}
else {
validate14.errors = [{instancePath:instancePath+"/cm",schemaPath:"#/properties/cm/type",keyword:"type",params:{type: "number"},message:"must be number"}];
return false;
}
}
var valid0 = _errs2 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.src !== undefined){
let data1 = data.src;
const _errs4 = errors;
if(!(((data1 === "measured") || (data1 === "spec")) || (data1 === "estimated"))){
validate14.errors = [{instancePath:instancePath+"/src",schemaPath:"#/definitions/source/enum",keyword:"enum",params:{allowedValues: schema14.enum},message:"must be equal to one of the allowed values"}];
return false;
}
var valid0 = _errs4 === errors;
}
else {
var valid0 = true;
}
}
}
}
}
else {
validate14.errors = [{instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
validate14.errors = vErrors;
return errors === 0;
}

const schema19 = {"type":"object","additionalProperties":false,"required":["deg","src"],"properties":{"deg":{"type":"number","minimum":1,"maximum":89},"src":{"$ref":"#/definitions/source"}}};

function validate16(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(errors === 0){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if(((data.deg === undefined) && (missing0 = "deg")) || ((data.src === undefined) && (missing0 = "src"))){
validate16.errors = [{instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: missing0},message:"must have required property '"+missing0+"'"}];
return false;
}
else {
const _errs1 = errors;
for(const key0 in data){
if(!((key0 === "deg") || (key0 === "src"))){
validate16.errors = [{instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs1 === errors){
if(data.deg !== undefined){
let data0 = data.deg;
const _errs2 = errors;
if(errors === _errs2){
if((typeof data0 == "number") && (isFinite(data0))){
if(data0 > 89 || isNaN(data0)){
validate16.errors = [{instancePath:instancePath+"/deg",schemaPath:"#/properties/deg/maximum",keyword:"maximum",params:{comparison: "<=", limit: 89},message:"must be <= 89"}];
return false;
}
else {
if(data0 < 1 || isNaN(data0)){
validate16.errors = [{instancePath:instancePath+"/deg",schemaPath:"#/properties/deg/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"}];
return false;
}
}
}
else {
validate16.errors = [{instancePath:instancePath+"/deg",schemaPath:"#/properties/deg/type",keyword:"type",params:{type: "number"},message:"must be number"}];
return false;
}
}
var valid0 = _errs2 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.src !== undefined){
let data1 = data.src;
const _errs4 = errors;
if(!(((data1 === "measured") || (data1 === "spec")) || (data1 === "estimated"))){
validate16.errors = [{instancePath:instancePath+"/src",schemaPath:"#/definitions/source/enum",keyword:"enum",params:{allowedValues: schema14.enum},message:"must be equal to one of the allowed values"}];
return false;
}
var valid0 = _errs4 === errors;
}
else {
var valid0 = true;
}
}
}
}
}
else {
validate16.errors = [{instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
validate16.errors = vErrors;
return errors === 0;
}


function validate11(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(errors === 0){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if((((data.height === undefined) && (missing0 = "height")) || ((data.slopes === undefined) && (missing0 = "slopes"))) || ((data.openings === undefined) && (missing0 = "openings"))){
validate11.errors = [{instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: missing0},message:"must have required property '"+missing0+"'"}];
return false;
}
else {
const _errs1 = errors;
for(const key0 in data){
if(!(((((key0 === "height") || (key0 === "outline")) || (key0 === "northDeg")) || (key0 === "slopes")) || (key0 === "openings"))){
validate11.errors = [{instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs1 === errors){
if(data.height !== undefined){
const _errs2 = errors;
if(!(validate12(data.height, {instancePath:instancePath+"/height",parentData:data,parentDataProperty:"height",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid0 = _errs2 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.outline !== undefined){
let data1 = data.outline;
const _errs3 = errors;
if(errors === _errs3){
if(Array.isArray(data1)){
if(data1.length > 100){
validate11.errors = [{instancePath:instancePath+"/outline",schemaPath:"#/properties/outline/maxItems",keyword:"maxItems",params:{limit: 100},message:"must NOT have more than 100 items"}];
return false;
}
else {
if(data1.length < 3){
validate11.errors = [{instancePath:instancePath+"/outline",schemaPath:"#/properties/outline/minItems",keyword:"minItems",params:{limit: 3},message:"must NOT have fewer than 3 items"}];
return false;
}
else {
var valid1 = true;
const len0 = data1.length;
for(let i0=0; i0<len0; i0++){
let data2 = data1[i0];
const _errs5 = errors;
if(errors === _errs5){
if(Array.isArray(data2)){
if(data2.length > 2){
validate11.errors = [{instancePath:instancePath+"/outline/" + i0,schemaPath:"#/properties/outline/items/maxItems",keyword:"maxItems",params:{limit: 2},message:"must NOT have more than 2 items"}];
return false;
}
else {
if(data2.length < 2){
validate11.errors = [{instancePath:instancePath+"/outline/" + i0,schemaPath:"#/properties/outline/items/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"}];
return false;
}
else {
var valid2 = true;
const len1 = data2.length;
for(let i1=0; i1<len1; i1++){
let data3 = data2[i1];
const _errs7 = errors;
const _errs8 = errors;
if(errors === _errs8){
if((typeof data3 == "number") && (isFinite(data3))){
if(data3 > 5000 || isNaN(data3)){
validate11.errors = [{instancePath:instancePath+"/outline/" + i0+"/" + i1,schemaPath:"#/definitions/coordinate/maximum",keyword:"maximum",params:{comparison: "<=", limit: 5000},message:"must be <= 5000"}];
return false;
}
else {
if(data3 < -5000 || isNaN(data3)){
validate11.errors = [{instancePath:instancePath+"/outline/" + i0+"/" + i1,schemaPath:"#/definitions/coordinate/minimum",keyword:"minimum",params:{comparison: ">=", limit: -5000},message:"must be >= -5000"}];
return false;
}
}
}
else {
validate11.errors = [{instancePath:instancePath+"/outline/" + i0+"/" + i1,schemaPath:"#/definitions/coordinate/type",keyword:"type",params:{type: "number"},message:"must be number"}];
return false;
}
}
var valid2 = _errs7 === errors;
if(!valid2){
break;
}
}
}
}
}
else {
validate11.errors = [{instancePath:instancePath+"/outline/" + i0,schemaPath:"#/properties/outline/items/type",keyword:"type",params:{type: "array"},message:"must be array"}];
return false;
}
}
var valid1 = _errs5 === errors;
if(!valid1){
break;
}
}
}
}
}
else {
validate11.errors = [{instancePath:instancePath+"/outline",schemaPath:"#/properties/outline/type",keyword:"type",params:{type: "array"},message:"must be array"}];
return false;
}
}
var valid0 = _errs3 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.northDeg !== undefined){
let data4 = data.northDeg;
const _errs10 = errors;
const _errs11 = errors;
if(errors === _errs11){
if((typeof data4 == "number") && (isFinite(data4))){
if(data4 < 0 || isNaN(data4)){
validate11.errors = [{instancePath:instancePath+"/northDeg",schemaPath:"#/definitions/direction/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"}];
return false;
}
else {
if(data4 >= 360 || isNaN(data4)){
validate11.errors = [{instancePath:instancePath+"/northDeg",schemaPath:"#/definitions/direction/exclusiveMaximum",keyword:"exclusiveMaximum",params:{comparison: "<", limit: 360},message:"must be < 360"}];
return false;
}
}
}
else {
validate11.errors = [{instancePath:instancePath+"/northDeg",schemaPath:"#/definitions/direction/type",keyword:"type",params:{type: "number"},message:"must be number"}];
return false;
}
}
var valid0 = _errs10 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.slopes !== undefined){
let data5 = data.slopes;
const _errs13 = errors;
if(errors === _errs13){
if(Array.isArray(data5)){
if(data5.length > 100){
validate11.errors = [{instancePath:instancePath+"/slopes",schemaPath:"#/properties/slopes/maxItems",keyword:"maxItems",params:{limit: 100},message:"must NOT have more than 100 items"}];
return false;
}
else {
var valid5 = true;
const len2 = data5.length;
for(let i2=0; i2<len2; i2++){
let data6 = data5[i2];
const _errs15 = errors;
if(errors === _errs15){
if(data6 && typeof data6 == "object" && !Array.isArray(data6)){
let missing1;
if((((data6.wall === undefined) && (missing1 = "wall")) || ((data6.knee === undefined) && (missing1 = "knee"))) || ((data6.angle === undefined) && (missing1 = "angle"))){
validate11.errors = [{instancePath:instancePath+"/slopes/" + i2,schemaPath:"#/properties/slopes/items/required",keyword:"required",params:{missingProperty: missing1},message:"must have required property '"+missing1+"'"}];
return false;
}
else {
const _errs17 = errors;
for(const key1 in data6){
if(!(((key1 === "wall") || (key1 === "knee")) || (key1 === "angle"))){
validate11.errors = [{instancePath:instancePath+"/slopes/" + i2,schemaPath:"#/properties/slopes/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs17 === errors){
if(data6.wall !== undefined){
let data7 = data6.wall;
const _errs18 = errors;
if(!(((typeof data7 == "number") && (!(data7 % 1) && !isNaN(data7))) && (isFinite(data7)))){
validate11.errors = [{instancePath:instancePath+"/slopes/" + i2+"/wall",schemaPath:"#/properties/slopes/items/properties/wall/type",keyword:"type",params:{type: "integer"},message:"must be integer"}];
return false;
}
if(errors === _errs18){
if((typeof data7 == "number") && (isFinite(data7))){
if(data7 > 99 || isNaN(data7)){
validate11.errors = [{instancePath:instancePath+"/slopes/" + i2+"/wall",schemaPath:"#/properties/slopes/items/properties/wall/maximum",keyword:"maximum",params:{comparison: "<=", limit: 99},message:"must be <= 99"}];
return false;
}
else {
if(data7 < 0 || isNaN(data7)){
validate11.errors = [{instancePath:instancePath+"/slopes/" + i2+"/wall",schemaPath:"#/properties/slopes/items/properties/wall/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"}];
return false;
}
}
}
}
var valid6 = _errs18 === errors;
}
else {
var valid6 = true;
}
if(valid6){
if(data6.knee !== undefined){
const _errs20 = errors;
if(!(validate14(data6.knee, {instancePath:instancePath+"/slopes/" + i2+"/knee",parentData:data6,parentDataProperty:"knee",rootData}))){
vErrors = vErrors === null ? validate14.errors : vErrors.concat(validate14.errors);
errors = vErrors.length;
}
var valid6 = _errs20 === errors;
}
else {
var valid6 = true;
}
if(valid6){
if(data6.angle !== undefined){
const _errs21 = errors;
if(!(validate16(data6.angle, {instancePath:instancePath+"/slopes/" + i2+"/angle",parentData:data6,parentDataProperty:"angle",rootData}))){
vErrors = vErrors === null ? validate16.errors : vErrors.concat(validate16.errors);
errors = vErrors.length;
}
var valid6 = _errs21 === errors;
}
else {
var valid6 = true;
}
}
}
}
}
}
else {
validate11.errors = [{instancePath:instancePath+"/slopes/" + i2,schemaPath:"#/properties/slopes/items/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
var valid5 = _errs15 === errors;
if(!valid5){
break;
}
}
}
}
else {
validate11.errors = [{instancePath:instancePath+"/slopes",schemaPath:"#/properties/slopes/type",keyword:"type",params:{type: "array"},message:"must be array"}];
return false;
}
}
var valid0 = _errs13 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.openings !== undefined){
let data10 = data.openings;
const _errs22 = errors;
if(errors === _errs22){
if(Array.isArray(data10)){
if(data10.length > 0){
validate11.errors = [{instancePath:instancePath+"/openings",schemaPath:"#/properties/openings/maxItems",keyword:"maxItems",params:{limit: 0},message:"must NOT have more than 0 items"}];
return false;
}
}
else {
validate11.errors = [{instancePath:instancePath+"/openings",schemaPath:"#/properties/openings/type",keyword:"type",params:{type: "array"},message:"must be array"}];
return false;
}
}
var valid0 = _errs22 === errors;
}
else {
var valid0 = true;
}
}
}
}
}
}
}
}
else {
validate11.errors = [{instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
validate11.errors = vErrors;
return errors === 0;
}

const schema21 = {"type":"object","additionalProperties":false,"required":["name","d","h","assembled"],"properties":{"name":{"type":"string","minLength":1,"maxLength":100},"w":{"$ref":"#/definitions/length"},"d":{"$ref":"#/definitions/length"},"h":{"$ref":"#/definitions/length"},"assembled":{"enum":["lying","standing"]},"assemblyHeight":{"$ref":"#/definitions/length"}}};

function validate19(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(errors === 0){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if(((((data.name === undefined) && (missing0 = "name")) || ((data.d === undefined) && (missing0 = "d"))) || ((data.h === undefined) && (missing0 = "h"))) || ((data.assembled === undefined) && (missing0 = "assembled"))){
validate19.errors = [{instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: missing0},message:"must have required property '"+missing0+"'"}];
return false;
}
else {
const _errs1 = errors;
for(const key0 in data){
if(!((((((key0 === "name") || (key0 === "w")) || (key0 === "d")) || (key0 === "h")) || (key0 === "assembled")) || (key0 === "assemblyHeight"))){
validate19.errors = [{instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs1 === errors){
if(data.name !== undefined){
let data0 = data.name;
const _errs2 = errors;
if(errors === _errs2){
if(typeof data0 === "string"){
if(data0.length > 100){
validate19.errors = [{instancePath:instancePath+"/name",schemaPath:"#/properties/name/maxLength",keyword:"maxLength",params:{limit: 100},message:"must NOT have more than 100 characters"}];
return false;
}
else {
if(data0.length < 1){
validate19.errors = [{instancePath:instancePath+"/name",schemaPath:"#/properties/name/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"}];
return false;
}
}
}
else {
validate19.errors = [{instancePath:instancePath+"/name",schemaPath:"#/properties/name/type",keyword:"type",params:{type: "string"},message:"must be string"}];
return false;
}
}
var valid0 = _errs2 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.w !== undefined){
const _errs4 = errors;
if(!(validate12(data.w, {instancePath:instancePath+"/w",parentData:data,parentDataProperty:"w",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid0 = _errs4 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.d !== undefined){
const _errs5 = errors;
if(!(validate12(data.d, {instancePath:instancePath+"/d",parentData:data,parentDataProperty:"d",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid0 = _errs5 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.h !== undefined){
const _errs6 = errors;
if(!(validate12(data.h, {instancePath:instancePath+"/h",parentData:data,parentDataProperty:"h",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid0 = _errs6 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.assembled !== undefined){
let data4 = data.assembled;
const _errs7 = errors;
if(!((data4 === "lying") || (data4 === "standing"))){
validate19.errors = [{instancePath:instancePath+"/assembled",schemaPath:"#/properties/assembled/enum",keyword:"enum",params:{allowedValues: schema21.properties.assembled.enum},message:"must be equal to one of the allowed values"}];
return false;
}
var valid0 = _errs7 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.assemblyHeight !== undefined){
const _errs8 = errors;
if(!(validate12(data.assemblyHeight, {instancePath:instancePath+"/assemblyHeight",parentData:data,parentDataProperty:"assemblyHeight",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid0 = _errs8 === errors;
}
else {
var valid0 = true;
}
}
}
}
}
}
}
}
}
else {
validate19.errors = [{instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
validate19.errors = vErrors;
return errors === 0;
}

const schema22 = {"type":"object","additionalProperties":false,"required":["roomId","placements"],"properties":{"roomId":{"type":"string"},"placements":{"type":"array","maxItems":500,"items":{"type":"object","additionalProperties":false,"required":["itemId","x","y","z","rot"],"properties":{"itemId":{"type":"string"},"x":{"$ref":"#/definitions/coordinate"},"y":{"$ref":"#/definitions/coordinate"},"z":{"type":"number","minimum":0,"maximum":5000},"rot":{"$ref":"#/definitions/direction"}}}}}};

function validate25(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(errors === 0){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if(((data.roomId === undefined) && (missing0 = "roomId")) || ((data.placements === undefined) && (missing0 = "placements"))){
validate25.errors = [{instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: missing0},message:"must have required property '"+missing0+"'"}];
return false;
}
else {
const _errs1 = errors;
for(const key0 in data){
if(!((key0 === "roomId") || (key0 === "placements"))){
validate25.errors = [{instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs1 === errors){
if(data.roomId !== undefined){
const _errs2 = errors;
if(typeof data.roomId !== "string"){
validate25.errors = [{instancePath:instancePath+"/roomId",schemaPath:"#/properties/roomId/type",keyword:"type",params:{type: "string"},message:"must be string"}];
return false;
}
var valid0 = _errs2 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.placements !== undefined){
let data1 = data.placements;
const _errs4 = errors;
if(errors === _errs4){
if(Array.isArray(data1)){
if(data1.length > 500){
validate25.errors = [{instancePath:instancePath+"/placements",schemaPath:"#/properties/placements/maxItems",keyword:"maxItems",params:{limit: 500},message:"must NOT have more than 500 items"}];
return false;
}
else {
var valid1 = true;
const len0 = data1.length;
for(let i0=0; i0<len0; i0++){
let data2 = data1[i0];
const _errs6 = errors;
if(errors === _errs6){
if(data2 && typeof data2 == "object" && !Array.isArray(data2)){
let missing1;
if((((((data2.itemId === undefined) && (missing1 = "itemId")) || ((data2.x === undefined) && (missing1 = "x"))) || ((data2.y === undefined) && (missing1 = "y"))) || ((data2.z === undefined) && (missing1 = "z"))) || ((data2.rot === undefined) && (missing1 = "rot"))){
validate25.errors = [{instancePath:instancePath+"/placements/" + i0,schemaPath:"#/properties/placements/items/required",keyword:"required",params:{missingProperty: missing1},message:"must have required property '"+missing1+"'"}];
return false;
}
else {
const _errs8 = errors;
for(const key1 in data2){
if(!(((((key1 === "itemId") || (key1 === "x")) || (key1 === "y")) || (key1 === "z")) || (key1 === "rot"))){
validate25.errors = [{instancePath:instancePath+"/placements/" + i0,schemaPath:"#/properties/placements/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs8 === errors){
if(data2.itemId !== undefined){
const _errs9 = errors;
if(typeof data2.itemId !== "string"){
validate25.errors = [{instancePath:instancePath+"/placements/" + i0+"/itemId",schemaPath:"#/properties/placements/items/properties/itemId/type",keyword:"type",params:{type: "string"},message:"must be string"}];
return false;
}
var valid2 = _errs9 === errors;
}
else {
var valid2 = true;
}
if(valid2){
if(data2.x !== undefined){
let data4 = data2.x;
const _errs11 = errors;
const _errs12 = errors;
if(errors === _errs12){
if((typeof data4 == "number") && (isFinite(data4))){
if(data4 > 5000 || isNaN(data4)){
validate25.errors = [{instancePath:instancePath+"/placements/" + i0+"/x",schemaPath:"#/definitions/coordinate/maximum",keyword:"maximum",params:{comparison: "<=", limit: 5000},message:"must be <= 5000"}];
return false;
}
else {
if(data4 < -5000 || isNaN(data4)){
validate25.errors = [{instancePath:instancePath+"/placements/" + i0+"/x",schemaPath:"#/definitions/coordinate/minimum",keyword:"minimum",params:{comparison: ">=", limit: -5000},message:"must be >= -5000"}];
return false;
}
}
}
else {
validate25.errors = [{instancePath:instancePath+"/placements/" + i0+"/x",schemaPath:"#/definitions/coordinate/type",keyword:"type",params:{type: "number"},message:"must be number"}];
return false;
}
}
var valid2 = _errs11 === errors;
}
else {
var valid2 = true;
}
if(valid2){
if(data2.y !== undefined){
let data5 = data2.y;
const _errs14 = errors;
const _errs15 = errors;
if(errors === _errs15){
if((typeof data5 == "number") && (isFinite(data5))){
if(data5 > 5000 || isNaN(data5)){
validate25.errors = [{instancePath:instancePath+"/placements/" + i0+"/y",schemaPath:"#/definitions/coordinate/maximum",keyword:"maximum",params:{comparison: "<=", limit: 5000},message:"must be <= 5000"}];
return false;
}
else {
if(data5 < -5000 || isNaN(data5)){
validate25.errors = [{instancePath:instancePath+"/placements/" + i0+"/y",schemaPath:"#/definitions/coordinate/minimum",keyword:"minimum",params:{comparison: ">=", limit: -5000},message:"must be >= -5000"}];
return false;
}
}
}
else {
validate25.errors = [{instancePath:instancePath+"/placements/" + i0+"/y",schemaPath:"#/definitions/coordinate/type",keyword:"type",params:{type: "number"},message:"must be number"}];
return false;
}
}
var valid2 = _errs14 === errors;
}
else {
var valid2 = true;
}
if(valid2){
if(data2.z !== undefined){
let data6 = data2.z;
const _errs17 = errors;
if(errors === _errs17){
if((typeof data6 == "number") && (isFinite(data6))){
if(data6 > 5000 || isNaN(data6)){
validate25.errors = [{instancePath:instancePath+"/placements/" + i0+"/z",schemaPath:"#/properties/placements/items/properties/z/maximum",keyword:"maximum",params:{comparison: "<=", limit: 5000},message:"must be <= 5000"}];
return false;
}
else {
if(data6 < 0 || isNaN(data6)){
validate25.errors = [{instancePath:instancePath+"/placements/" + i0+"/z",schemaPath:"#/properties/placements/items/properties/z/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"}];
return false;
}
}
}
else {
validate25.errors = [{instancePath:instancePath+"/placements/" + i0+"/z",schemaPath:"#/properties/placements/items/properties/z/type",keyword:"type",params:{type: "number"},message:"must be number"}];
return false;
}
}
var valid2 = _errs17 === errors;
}
else {
var valid2 = true;
}
if(valid2){
if(data2.rot !== undefined){
let data7 = data2.rot;
const _errs19 = errors;
const _errs20 = errors;
if(errors === _errs20){
if((typeof data7 == "number") && (isFinite(data7))){
if(data7 < 0 || isNaN(data7)){
validate25.errors = [{instancePath:instancePath+"/placements/" + i0+"/rot",schemaPath:"#/definitions/direction/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"}];
return false;
}
else {
if(data7 >= 360 || isNaN(data7)){
validate25.errors = [{instancePath:instancePath+"/placements/" + i0+"/rot",schemaPath:"#/definitions/direction/exclusiveMaximum",keyword:"exclusiveMaximum",params:{comparison: "<", limit: 360},message:"must be < 360"}];
return false;
}
}
}
else {
validate25.errors = [{instancePath:instancePath+"/placements/" + i0+"/rot",schemaPath:"#/definitions/direction/type",keyword:"type",params:{type: "number"},message:"must be number"}];
return false;
}
}
var valid2 = _errs19 === errors;
}
else {
var valid2 = true;
}
}
}
}
}
}
}
}
else {
validate25.errors = [{instancePath:instancePath+"/placements/" + i0,schemaPath:"#/properties/placements/items/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
var valid1 = _errs6 === errors;
if(!valid1){
break;
}
}
}
}
else {
validate25.errors = [{instancePath:instancePath+"/placements",schemaPath:"#/properties/placements/type",keyword:"type",params:{type: "array"},message:"must be array"}];
return false;
}
}
var valid0 = _errs4 === errors;
}
else {
var valid0 = true;
}
}
}
}
}
else {
validate25.errors = [{instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
validate25.errors = vErrors;
return errors === 0;
}


function validate10(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(errors === 0){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if(((((data.schemaVersion === undefined) && (missing0 = "schemaVersion")) || ((data.rooms === undefined) && (missing0 = "rooms"))) || ((data.items === undefined) && (missing0 = "items"))) || ((data.layouts === undefined) && (missing0 = "layouts"))){
validate10.errors = [{instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: missing0},message:"must have required property '"+missing0+"'"}];
return false;
}
else {
const _errs1 = errors;
for(const key0 in data){
if(!((((key0 === "schemaVersion") || (key0 === "rooms")) || (key0 === "items")) || (key0 === "layouts"))){
validate10.errors = [{instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs1 === errors){
if(data.schemaVersion !== undefined){
const _errs2 = errors;
if(1 !== data.schemaVersion){
validate10.errors = [{instancePath:instancePath+"/schemaVersion",schemaPath:"#/properties/schemaVersion/const",keyword:"const",params:{allowedValue: 1},message:"must be equal to constant"}];
return false;
}
var valid0 = _errs2 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.rooms !== undefined){
let data1 = data.rooms;
const _errs3 = errors;
if(errors === _errs3){
if(data1 && typeof data1 == "object" && !Array.isArray(data1)){
if(Object.keys(data1).length > 20){
validate10.errors = [{instancePath:instancePath+"/rooms",schemaPath:"#/properties/rooms/maxProperties",keyword:"maxProperties",params:{limit: 20},message:"must NOT have more than 20 properties"}];
return false;
}
else {
if(Object.keys(data1).length < 1){
validate10.errors = [{instancePath:instancePath+"/rooms",schemaPath:"#/properties/rooms/minProperties",keyword:"minProperties",params:{limit: 1},message:"must NOT have fewer than 1 properties"}];
return false;
}
else {
const _errs5 = errors;
for(const key1 in data1){
if(!(pattern0.test(key1))){
validate10.errors = [{instancePath:instancePath+"/rooms",schemaPath:"#/properties/rooms/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs5 === errors){
var valid1 = true;
for(const key2 in data1){
if(pattern0.test(key2)){
const _errs6 = errors;
if(!(validate11(data1[key2], {instancePath:instancePath+"/rooms/" + key2.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data1,parentDataProperty:key2,rootData}))){
vErrors = vErrors === null ? validate11.errors : vErrors.concat(validate11.errors);
errors = vErrors.length;
}
var valid1 = _errs6 === errors;
if(!valid1){
break;
}
}
}
}
}
}
}
else {
validate10.errors = [{instancePath:instancePath+"/rooms",schemaPath:"#/properties/rooms/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
var valid0 = _errs3 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.items !== undefined){
let data3 = data.items;
const _errs7 = errors;
if(errors === _errs7){
if(data3 && typeof data3 == "object" && !Array.isArray(data3)){
if(Object.keys(data3).length > 500){
validate10.errors = [{instancePath:instancePath+"/items",schemaPath:"#/properties/items/maxProperties",keyword:"maxProperties",params:{limit: 500},message:"must NOT have more than 500 properties"}];
return false;
}
else {
if(Object.keys(data3).length < 1){
validate10.errors = [{instancePath:instancePath+"/items",schemaPath:"#/properties/items/minProperties",keyword:"minProperties",params:{limit: 1},message:"must NOT have fewer than 1 properties"}];
return false;
}
else {
const _errs9 = errors;
for(const key3 in data3){
if(!(pattern0.test(key3))){
validate10.errors = [{instancePath:instancePath+"/items",schemaPath:"#/properties/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key3},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs9 === errors){
var valid2 = true;
for(const key4 in data3){
if(pattern0.test(key4)){
const _errs10 = errors;
if(!(validate19(data3[key4], {instancePath:instancePath+"/items/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data3,parentDataProperty:key4,rootData}))){
vErrors = vErrors === null ? validate19.errors : vErrors.concat(validate19.errors);
errors = vErrors.length;
}
var valid2 = _errs10 === errors;
if(!valid2){
break;
}
}
}
}
}
}
}
else {
validate10.errors = [{instancePath:instancePath+"/items",schemaPath:"#/properties/items/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
var valid0 = _errs7 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.layouts !== undefined){
let data5 = data.layouts;
const _errs11 = errors;
if(errors === _errs11){
if(data5 && typeof data5 == "object" && !Array.isArray(data5)){
if(Object.keys(data5).length > 50){
validate10.errors = [{instancePath:instancePath+"/layouts",schemaPath:"#/properties/layouts/maxProperties",keyword:"maxProperties",params:{limit: 50},message:"must NOT have more than 50 properties"}];
return false;
}
else {
const _errs13 = errors;
for(const key5 in data5){
if(!(pattern0.test(key5))){
validate10.errors = [{instancePath:instancePath+"/layouts",schemaPath:"#/properties/layouts/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key5},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs13 === errors){
var valid3 = true;
for(const key6 in data5){
if(pattern0.test(key6)){
const _errs14 = errors;
if(!(validate25(data5[key6], {instancePath:instancePath+"/layouts/" + key6.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data5,parentDataProperty:key6,rootData}))){
vErrors = vErrors === null ? validate25.errors : vErrors.concat(validate25.errors);
errors = vErrors.length;
}
var valid3 = _errs14 === errors;
if(!valid3){
break;
}
}
}
}
}
}
else {
validate10.errors = [{instancePath:instancePath+"/layouts",schemaPath:"#/properties/layouts/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
var valid0 = _errs11 === errors;
}
else {
var valid0 = true;
}
}
}
}
}
}
}
else {
validate10.errors = [{instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
validate10.errors = vErrors;
return errors === 0;
}

