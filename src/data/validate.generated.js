// @ts-nocheck
// Erzeugt aus project.schema.json mit „npm run schema“. Nicht von Hand ändern.
"use strict";
export const validate = validate10;
export default validate10;
const schema11 = {"$schema":"http://json-schema.org/draft-07/schema#","title":"Datenvertrag v5","type":"object","additionalProperties":false,"required":["schemaVersion","rooms","items","layouts"],"properties":{"schemaVersion":{"const":5},"rooms":{"type":"object","minProperties":1,"maxProperties":20,"additionalProperties":false,"patternProperties":{"^[A-Za-z][A-Za-z0-9_-]{0,39}$":{"$ref":"#/definitions/room"}}},"items":{"type":"object","maxProperties":500,"additionalProperties":false,"patternProperties":{"^[A-Za-z][A-Za-z0-9_-]{0,39}$":{"$ref":"#/definitions/item"}}},"access":{"type":"object","additionalProperties":false,"properties":{"house":{"$ref":"#/definitions/passageOrNone"},"flat":{"$ref":"#/definitions/passageOrNone"}}},"layouts":{"type":"object","maxProperties":50,"additionalProperties":false,"patternProperties":{"^[A-Za-z][A-Za-z0-9_-]{0,39}$":{"$ref":"#/definitions/layout"}}}},"definitions":{"passage":{"type":"object","additionalProperties":false,"required":["w","h"],"properties":{"w":{"$ref":"#/definitions/length"},"h":{"$ref":"#/definitions/length"}}},"passageOrNone":{"if":{"type":"string"},"then":{"const":"none"},"else":{"$ref":"#/definitions/passage"}},"source":{"enum":["measured","spec","estimated"]},"length":{"type":"object","additionalProperties":false,"required":["cm","src"],"properties":{"cm":{"type":"number","minimum":1,"maximum":5000},"src":{"$ref":"#/definitions/source"}}},"lengthFromZero":{"type":"object","additionalProperties":false,"required":["cm","src"],"properties":{"cm":{"type":"number","minimum":0,"maximum":5000},"src":{"$ref":"#/definitions/source"}}},"angle":{"type":"object","additionalProperties":false,"required":["deg","src"],"properties":{"deg":{"type":"number","minimum":1,"maximum":89},"src":{"$ref":"#/definitions/source"}}},"coordinate":{"type":"number","minimum":-5000,"maximum":5000},"direction":{"type":"number","minimum":0,"exclusiveMaximum":360},"room":{"type":"object","additionalProperties":false,"required":["height","slopes","openings"],"properties":{"height":{"$ref":"#/definitions/length"},"outline":{"type":"array","minItems":3,"maxItems":100,"items":{"type":"array","minItems":2,"maxItems":2,"items":{"$ref":"#/definitions/coordinate"}}},"outlineSrc":{"$ref":"#/definitions/source"},"cornerSrc":{"$ref":"#/definitions/source"},"entry":{"$ref":"#/definitions/passageOrNone"},"northDeg":{"$ref":"#/definitions/direction"},"slopes":{"type":"array","maxItems":100,"items":{"type":"object","additionalProperties":false,"required":["wall","knee","angle"],"properties":{"wall":{"type":"integer","minimum":0,"maximum":99},"knee":{"$ref":"#/definitions/lengthFromZero"},"angle":{"$ref":"#/definitions/angle"}}}},"openings":{"type":"object","maxProperties":40,"additionalProperties":false,"patternProperties":{"^[A-Za-z][A-Za-z0-9_-]{0,39}$":{"$ref":"#/definitions/opening"}}}}},"opening":{"type":"object","required":["type"],"properties":{"type":{"enum":["door","window","radiator"]}},"if":{"properties":{"type":{"const":"door"}}},"then":{"additionalProperties":false,"required":["type","wall","from","width","height","hinge","opens"],"properties":{"type":{},"wall":{"type":"integer","minimum":0,"maximum":99},"from":{"$ref":"#/definitions/lengthFromZero"},"width":{"$ref":"#/definitions/length"},"height":{"$ref":"#/definitions/length"},"hinge":{"enum":["start","end"]},"opens":{"enum":["in","out"]}}},"else":{"if":{"properties":{"type":{"const":"window"}}},"then":{"additionalProperties":false,"required":["type","wall","from","width","height","sill"],"properties":{"type":{},"wall":{"type":"integer","minimum":0,"maximum":99},"from":{"$ref":"#/definitions/lengthFromZero"},"width":{"$ref":"#/definitions/length"},"height":{"$ref":"#/definitions/length"},"sill":{"$ref":"#/definitions/lengthFromZero"}}},"else":{"additionalProperties":false,"required":["type","wall","from","width","height","sill","depth"],"properties":{"type":{},"wall":{"type":"integer","minimum":0,"maximum":99},"from":{"$ref":"#/definitions/lengthFromZero"},"width":{"$ref":"#/definitions/length"},"height":{"$ref":"#/definitions/length"},"sill":{"$ref":"#/definitions/lengthFromZero"},"depth":{"$ref":"#/definitions/length"}}}}},"item":{"type":"object","additionalProperties":false,"required":["name","d","h","assembled"],"properties":{"name":{"type":"string","minLength":1,"maxLength":100},"kind":{"enum":["wardrobe","shelf","dresser","bed","sofa","table","chair","box"]},"w":{"$ref":"#/definitions/length"},"d":{"$ref":"#/definitions/length"},"h":{"$ref":"#/definitions/length"},"frontH":{"$ref":"#/definitions/length"},"assembled":{"enum":["lying","standing","placed"]},"assemblyHeight":{"$ref":"#/definitions/length"},"transportParts":{"type":"array","maxItems":20,"items":{"type":"object","additionalProperties":false,"required":["w","d","h"],"properties":{"w":{"$ref":"#/definitions/length"},"d":{"$ref":"#/definitions/length"},"h":{"$ref":"#/definitions/length"}}}}}},"layout":{"type":"object","additionalProperties":false,"required":["roomId","placements"],"properties":{"roomId":{"type":"string"},"placements":{"type":"array","maxItems":500,"items":{"type":"object","additionalProperties":false,"required":["itemId","x","y","z","rot"],"properties":{"itemId":{"type":"string"},"x":{"$ref":"#/definitions/coordinate"},"y":{"$ref":"#/definitions/coordinate"},"z":{"type":"number","minimum":0,"maximum":5000},"rot":{"$ref":"#/definitions/direction"}}}}}}}};
const pattern0 = new RegExp("^[A-Za-z][A-Za-z0-9_-]{0,39}$", "u");
const schema12 = {"type":"object","additionalProperties":false,"required":["height","slopes","openings"],"properties":{"height":{"$ref":"#/definitions/length"},"outline":{"type":"array","minItems":3,"maxItems":100,"items":{"type":"array","minItems":2,"maxItems":2,"items":{"$ref":"#/definitions/coordinate"}}},"outlineSrc":{"$ref":"#/definitions/source"},"cornerSrc":{"$ref":"#/definitions/source"},"entry":{"$ref":"#/definitions/passageOrNone"},"northDeg":{"$ref":"#/definitions/direction"},"slopes":{"type":"array","maxItems":100,"items":{"type":"object","additionalProperties":false,"required":["wall","knee","angle"],"properties":{"wall":{"type":"integer","minimum":0,"maximum":99},"knee":{"$ref":"#/definitions/lengthFromZero"},"angle":{"$ref":"#/definitions/angle"}}}},"openings":{"type":"object","maxProperties":40,"additionalProperties":false,"patternProperties":{"^[A-Za-z][A-Za-z0-9_-]{0,39}$":{"$ref":"#/definitions/opening"}}}}};
const schema15 = {"type":"number","minimum":-5000,"maximum":5000};
const schema14 = {"enum":["measured","spec","estimated"]};
const schema20 = {"type":"number","minimum":0,"exclusiveMaximum":360};
const schema13 = {"type":"object","additionalProperties":false,"required":["cm","src"],"properties":{"cm":{"type":"number","minimum":1,"maximum":5000},"src":{"$ref":"#/definitions/source"}}};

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

const schema18 = {"if":{"type":"string"},"then":{"const":"none"},"else":{"$ref":"#/definitions/passage"}};
const schema19 = {"type":"object","additionalProperties":false,"required":["w","h"],"properties":{"w":{"$ref":"#/definitions/length"},"h":{"$ref":"#/definitions/length"}}};

function validate15(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(errors === 0){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if(((data.w === undefined) && (missing0 = "w")) || ((data.h === undefined) && (missing0 = "h"))){
validate15.errors = [{instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: missing0},message:"must have required property '"+missing0+"'"}];
return false;
}
else {
const _errs1 = errors;
for(const key0 in data){
if(!((key0 === "w") || (key0 === "h"))){
validate15.errors = [{instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs1 === errors){
if(data.w !== undefined){
const _errs2 = errors;
if(!(validate12(data.w, {instancePath:instancePath+"/w",parentData:data,parentDataProperty:"w",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid0 = _errs2 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.h !== undefined){
const _errs3 = errors;
if(!(validate12(data.h, {instancePath:instancePath+"/h",parentData:data,parentDataProperty:"h",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid0 = _errs3 === errors;
}
else {
var valid0 = true;
}
}
}
}
}
else {
validate15.errors = [{instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
validate15.errors = vErrors;
return errors === 0;
}


function validate14(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
const _errs0 = errors;
let valid0 = true;
const _errs1 = errors;
if(typeof data !== "string"){
const err0 = {};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
var _valid0 = _errs1 === errors;
errors = _errs0;
if(vErrors !== null){
if(_errs0){
vErrors.length = _errs0;
}
else {
vErrors = null;
}
}
let ifClause0;
if(_valid0){
const _errs3 = errors;
if("none" !== data){
validate14.errors = [{instancePath,schemaPath:"#/then/const",keyword:"const",params:{allowedValue: "none"},message:"must be equal to constant"}];
return false;
}
var _valid0 = _errs3 === errors;
valid0 = _valid0;
ifClause0 = "then";
}
else {
const _errs4 = errors;
if(!(validate15(data, {instancePath,parentData,parentDataProperty,rootData}))){
vErrors = vErrors === null ? validate15.errors : vErrors.concat(validate15.errors);
errors = vErrors.length;
}
var _valid0 = _errs4 === errors;
valid0 = _valid0;
ifClause0 = "else";
}
if(!valid0){
const err1 = {instancePath,schemaPath:"#/if",keyword:"if",params:{failingKeyword: ifClause0},message:"must match \""+ifClause0+"\" schema"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
validate14.errors = vErrors;
return false;
}
validate14.errors = vErrors;
return errors === 0;
}

const schema21 = {"type":"object","additionalProperties":false,"required":["cm","src"],"properties":{"cm":{"type":"number","minimum":0,"maximum":5000},"src":{"$ref":"#/definitions/source"}}};

function validate20(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(errors === 0){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if(((data.cm === undefined) && (missing0 = "cm")) || ((data.src === undefined) && (missing0 = "src"))){
validate20.errors = [{instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: missing0},message:"must have required property '"+missing0+"'"}];
return false;
}
else {
const _errs1 = errors;
for(const key0 in data){
if(!((key0 === "cm") || (key0 === "src"))){
validate20.errors = [{instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"}];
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
validate20.errors = [{instancePath:instancePath+"/cm",schemaPath:"#/properties/cm/maximum",keyword:"maximum",params:{comparison: "<=", limit: 5000},message:"must be <= 5000"}];
return false;
}
else {
if(data0 < 0 || isNaN(data0)){
validate20.errors = [{instancePath:instancePath+"/cm",schemaPath:"#/properties/cm/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"}];
return false;
}
}
}
else {
validate20.errors = [{instancePath:instancePath+"/cm",schemaPath:"#/properties/cm/type",keyword:"type",params:{type: "number"},message:"must be number"}];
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
validate20.errors = [{instancePath:instancePath+"/src",schemaPath:"#/definitions/source/enum",keyword:"enum",params:{allowedValues: schema14.enum},message:"must be equal to one of the allowed values"}];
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
validate20.errors = [{instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
validate20.errors = vErrors;
return errors === 0;
}

const schema23 = {"type":"object","additionalProperties":false,"required":["deg","src"],"properties":{"deg":{"type":"number","minimum":1,"maximum":89},"src":{"$ref":"#/definitions/source"}}};

function validate22(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(errors === 0){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if(((data.deg === undefined) && (missing0 = "deg")) || ((data.src === undefined) && (missing0 = "src"))){
validate22.errors = [{instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: missing0},message:"must have required property '"+missing0+"'"}];
return false;
}
else {
const _errs1 = errors;
for(const key0 in data){
if(!((key0 === "deg") || (key0 === "src"))){
validate22.errors = [{instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"}];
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
validate22.errors = [{instancePath:instancePath+"/deg",schemaPath:"#/properties/deg/maximum",keyword:"maximum",params:{comparison: "<=", limit: 89},message:"must be <= 89"}];
return false;
}
else {
if(data0 < 1 || isNaN(data0)){
validate22.errors = [{instancePath:instancePath+"/deg",schemaPath:"#/properties/deg/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"}];
return false;
}
}
}
else {
validate22.errors = [{instancePath:instancePath+"/deg",schemaPath:"#/properties/deg/type",keyword:"type",params:{type: "number"},message:"must be number"}];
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
validate22.errors = [{instancePath:instancePath+"/src",schemaPath:"#/definitions/source/enum",keyword:"enum",params:{allowedValues: schema14.enum},message:"must be equal to one of the allowed values"}];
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
validate22.errors = [{instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
validate22.errors = vErrors;
return errors === 0;
}

const schema25 = {"type":"object","required":["type"],"properties":{"type":{"enum":["door","window","radiator"]}},"if":{"properties":{"type":{"const":"door"}}},"then":{"additionalProperties":false,"required":["type","wall","from","width","height","hinge","opens"],"properties":{"type":{},"wall":{"type":"integer","minimum":0,"maximum":99},"from":{"$ref":"#/definitions/lengthFromZero"},"width":{"$ref":"#/definitions/length"},"height":{"$ref":"#/definitions/length"},"hinge":{"enum":["start","end"]},"opens":{"enum":["in","out"]}}},"else":{"if":{"properties":{"type":{"const":"window"}}},"then":{"additionalProperties":false,"required":["type","wall","from","width","height","sill"],"properties":{"type":{},"wall":{"type":"integer","minimum":0,"maximum":99},"from":{"$ref":"#/definitions/lengthFromZero"},"width":{"$ref":"#/definitions/length"},"height":{"$ref":"#/definitions/length"},"sill":{"$ref":"#/definitions/lengthFromZero"}}},"else":{"additionalProperties":false,"required":["type","wall","from","width","height","sill","depth"],"properties":{"type":{},"wall":{"type":"integer","minimum":0,"maximum":99},"from":{"$ref":"#/definitions/lengthFromZero"},"width":{"$ref":"#/definitions/length"},"height":{"$ref":"#/definitions/length"},"sill":{"$ref":"#/definitions/lengthFromZero"},"depth":{"$ref":"#/definitions/length"}}}}};

function validate24(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
const _errs1 = errors;
let valid0 = true;
const _errs2 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.type !== undefined){
if("door" !== data.type){
const err0 = {};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
}
}
var _valid0 = _errs2 === errors;
errors = _errs1;
if(vErrors !== null){
if(_errs1){
vErrors.length = _errs1;
}
else {
vErrors = null;
}
}
let ifClause0;
if(_valid0){
const _errs4 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if((((((((data.type === undefined) && (missing0 = "type")) || ((data.wall === undefined) && (missing0 = "wall"))) || ((data.from === undefined) && (missing0 = "from"))) || ((data.width === undefined) && (missing0 = "width"))) || ((data.height === undefined) && (missing0 = "height"))) || ((data.hinge === undefined) && (missing0 = "hinge"))) || ((data.opens === undefined) && (missing0 = "opens"))){
validate24.errors = [{instancePath,schemaPath:"#/then/required",keyword:"required",params:{missingProperty: missing0},message:"must have required property '"+missing0+"'"}];
return false;
}
else {
const _errs5 = errors;
for(const key0 in data){
if(!(((((((key0 === "type") || (key0 === "wall")) || (key0 === "from")) || (key0 === "width")) || (key0 === "height")) || (key0 === "hinge")) || (key0 === "opens"))){
validate24.errors = [{instancePath,schemaPath:"#/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs5 === errors){
if(data.wall !== undefined){
let data1 = data.wall;
const _errs6 = errors;
if(!(((typeof data1 == "number") && (!(data1 % 1) && !isNaN(data1))) && (isFinite(data1)))){
validate24.errors = [{instancePath:instancePath+"/wall",schemaPath:"#/then/properties/wall/type",keyword:"type",params:{type: "integer"},message:"must be integer"}];
return false;
}
if(errors === _errs6){
if((typeof data1 == "number") && (isFinite(data1))){
if(data1 > 99 || isNaN(data1)){
validate24.errors = [{instancePath:instancePath+"/wall",schemaPath:"#/then/properties/wall/maximum",keyword:"maximum",params:{comparison: "<=", limit: 99},message:"must be <= 99"}];
return false;
}
else {
if(data1 < 0 || isNaN(data1)){
validate24.errors = [{instancePath:instancePath+"/wall",schemaPath:"#/then/properties/wall/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"}];
return false;
}
}
}
}
var valid2 = _errs6 === errors;
}
else {
var valid2 = true;
}
if(valid2){
if(data.from !== undefined){
const _errs8 = errors;
if(!(validate20(data.from, {instancePath:instancePath+"/from",parentData:data,parentDataProperty:"from",rootData}))){
vErrors = vErrors === null ? validate20.errors : vErrors.concat(validate20.errors);
errors = vErrors.length;
}
var valid2 = _errs8 === errors;
}
else {
var valid2 = true;
}
if(valid2){
if(data.width !== undefined){
const _errs9 = errors;
if(!(validate12(data.width, {instancePath:instancePath+"/width",parentData:data,parentDataProperty:"width",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid2 = _errs9 === errors;
}
else {
var valid2 = true;
}
if(valid2){
if(data.height !== undefined){
const _errs10 = errors;
if(!(validate12(data.height, {instancePath:instancePath+"/height",parentData:data,parentDataProperty:"height",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid2 = _errs10 === errors;
}
else {
var valid2 = true;
}
if(valid2){
if(data.hinge !== undefined){
let data5 = data.hinge;
const _errs11 = errors;
if(!((data5 === "start") || (data5 === "end"))){
validate24.errors = [{instancePath:instancePath+"/hinge",schemaPath:"#/then/properties/hinge/enum",keyword:"enum",params:{allowedValues: schema25.then.properties.hinge.enum},message:"must be equal to one of the allowed values"}];
return false;
}
var valid2 = _errs11 === errors;
}
else {
var valid2 = true;
}
if(valid2){
if(data.opens !== undefined){
let data6 = data.opens;
const _errs12 = errors;
if(!((data6 === "in") || (data6 === "out"))){
validate24.errors = [{instancePath:instancePath+"/opens",schemaPath:"#/then/properties/opens/enum",keyword:"enum",params:{allowedValues: schema25.then.properties.opens.enum},message:"must be equal to one of the allowed values"}];
return false;
}
var valid2 = _errs12 === errors;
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
}
var _valid0 = _errs4 === errors;
valid0 = _valid0;
ifClause0 = "then";
}
else {
const _errs13 = errors;
const _errs14 = errors;
let valid3 = true;
const _errs15 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.type !== undefined){
if("window" !== data.type){
const err1 = {};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
}
}
var _valid1 = _errs15 === errors;
errors = _errs14;
if(vErrors !== null){
if(_errs14){
vErrors.length = _errs14;
}
else {
vErrors = null;
}
}
let ifClause1;
if(_valid1){
const _errs17 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing1;
if(((((((data.type === undefined) && (missing1 = "type")) || ((data.wall === undefined) && (missing1 = "wall"))) || ((data.from === undefined) && (missing1 = "from"))) || ((data.width === undefined) && (missing1 = "width"))) || ((data.height === undefined) && (missing1 = "height"))) || ((data.sill === undefined) && (missing1 = "sill"))){
validate24.errors = [{instancePath,schemaPath:"#/else/then/required",keyword:"required",params:{missingProperty: missing1},message:"must have required property '"+missing1+"'"}];
return false;
}
else {
const _errs18 = errors;
for(const key1 in data){
if(!((((((key1 === "type") || (key1 === "wall")) || (key1 === "from")) || (key1 === "width")) || (key1 === "height")) || (key1 === "sill"))){
validate24.errors = [{instancePath,schemaPath:"#/else/then/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs18 === errors){
if(data.wall !== undefined){
let data8 = data.wall;
const _errs19 = errors;
if(!(((typeof data8 == "number") && (!(data8 % 1) && !isNaN(data8))) && (isFinite(data8)))){
validate24.errors = [{instancePath:instancePath+"/wall",schemaPath:"#/else/then/properties/wall/type",keyword:"type",params:{type: "integer"},message:"must be integer"}];
return false;
}
if(errors === _errs19){
if((typeof data8 == "number") && (isFinite(data8))){
if(data8 > 99 || isNaN(data8)){
validate24.errors = [{instancePath:instancePath+"/wall",schemaPath:"#/else/then/properties/wall/maximum",keyword:"maximum",params:{comparison: "<=", limit: 99},message:"must be <= 99"}];
return false;
}
else {
if(data8 < 0 || isNaN(data8)){
validate24.errors = [{instancePath:instancePath+"/wall",schemaPath:"#/else/then/properties/wall/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"}];
return false;
}
}
}
}
var valid5 = _errs19 === errors;
}
else {
var valid5 = true;
}
if(valid5){
if(data.from !== undefined){
const _errs21 = errors;
if(!(validate20(data.from, {instancePath:instancePath+"/from",parentData:data,parentDataProperty:"from",rootData}))){
vErrors = vErrors === null ? validate20.errors : vErrors.concat(validate20.errors);
errors = vErrors.length;
}
var valid5 = _errs21 === errors;
}
else {
var valid5 = true;
}
if(valid5){
if(data.width !== undefined){
const _errs22 = errors;
if(!(validate12(data.width, {instancePath:instancePath+"/width",parentData:data,parentDataProperty:"width",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid5 = _errs22 === errors;
}
else {
var valid5 = true;
}
if(valid5){
if(data.height !== undefined){
const _errs23 = errors;
if(!(validate12(data.height, {instancePath:instancePath+"/height",parentData:data,parentDataProperty:"height",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid5 = _errs23 === errors;
}
else {
var valid5 = true;
}
if(valid5){
if(data.sill !== undefined){
const _errs24 = errors;
if(!(validate20(data.sill, {instancePath:instancePath+"/sill",parentData:data,parentDataProperty:"sill",rootData}))){
vErrors = vErrors === null ? validate20.errors : vErrors.concat(validate20.errors);
errors = vErrors.length;
}
var valid5 = _errs24 === errors;
}
else {
var valid5 = true;
}
}
}
}
}
}
}
}
var _valid1 = _errs17 === errors;
valid3 = _valid1;
ifClause1 = "then";
}
else {
const _errs25 = errors;
if(data && typeof data == "object" && !Array.isArray(data)){
let missing2;
if((((((((data.type === undefined) && (missing2 = "type")) || ((data.wall === undefined) && (missing2 = "wall"))) || ((data.from === undefined) && (missing2 = "from"))) || ((data.width === undefined) && (missing2 = "width"))) || ((data.height === undefined) && (missing2 = "height"))) || ((data.sill === undefined) && (missing2 = "sill"))) || ((data.depth === undefined) && (missing2 = "depth"))){
validate24.errors = [{instancePath,schemaPath:"#/else/else/required",keyword:"required",params:{missingProperty: missing2},message:"must have required property '"+missing2+"'"}];
return false;
}
else {
const _errs26 = errors;
for(const key2 in data){
if(!(((((((key2 === "type") || (key2 === "wall")) || (key2 === "from")) || (key2 === "width")) || (key2 === "height")) || (key2 === "sill")) || (key2 === "depth"))){
validate24.errors = [{instancePath,schemaPath:"#/else/else/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs26 === errors){
if(data.wall !== undefined){
let data13 = data.wall;
const _errs27 = errors;
if(!(((typeof data13 == "number") && (!(data13 % 1) && !isNaN(data13))) && (isFinite(data13)))){
validate24.errors = [{instancePath:instancePath+"/wall",schemaPath:"#/else/else/properties/wall/type",keyword:"type",params:{type: "integer"},message:"must be integer"}];
return false;
}
if(errors === _errs27){
if((typeof data13 == "number") && (isFinite(data13))){
if(data13 > 99 || isNaN(data13)){
validate24.errors = [{instancePath:instancePath+"/wall",schemaPath:"#/else/else/properties/wall/maximum",keyword:"maximum",params:{comparison: "<=", limit: 99},message:"must be <= 99"}];
return false;
}
else {
if(data13 < 0 || isNaN(data13)){
validate24.errors = [{instancePath:instancePath+"/wall",schemaPath:"#/else/else/properties/wall/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"}];
return false;
}
}
}
}
var valid6 = _errs27 === errors;
}
else {
var valid6 = true;
}
if(valid6){
if(data.from !== undefined){
const _errs29 = errors;
if(!(validate20(data.from, {instancePath:instancePath+"/from",parentData:data,parentDataProperty:"from",rootData}))){
vErrors = vErrors === null ? validate20.errors : vErrors.concat(validate20.errors);
errors = vErrors.length;
}
var valid6 = _errs29 === errors;
}
else {
var valid6 = true;
}
if(valid6){
if(data.width !== undefined){
const _errs30 = errors;
if(!(validate12(data.width, {instancePath:instancePath+"/width",parentData:data,parentDataProperty:"width",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid6 = _errs30 === errors;
}
else {
var valid6 = true;
}
if(valid6){
if(data.height !== undefined){
const _errs31 = errors;
if(!(validate12(data.height, {instancePath:instancePath+"/height",parentData:data,parentDataProperty:"height",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid6 = _errs31 === errors;
}
else {
var valid6 = true;
}
if(valid6){
if(data.sill !== undefined){
const _errs32 = errors;
if(!(validate20(data.sill, {instancePath:instancePath+"/sill",parentData:data,parentDataProperty:"sill",rootData}))){
vErrors = vErrors === null ? validate20.errors : vErrors.concat(validate20.errors);
errors = vErrors.length;
}
var valid6 = _errs32 === errors;
}
else {
var valid6 = true;
}
if(valid6){
if(data.depth !== undefined){
const _errs33 = errors;
if(!(validate12(data.depth, {instancePath:instancePath+"/depth",parentData:data,parentDataProperty:"depth",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid6 = _errs33 === errors;
}
else {
var valid6 = true;
}
}
}
}
}
}
}
}
}
var _valid1 = _errs25 === errors;
valid3 = _valid1;
ifClause1 = "else";
}
if(!valid3){
const err2 = {instancePath,schemaPath:"#/else/if",keyword:"if",params:{failingKeyword: ifClause1},message:"must match \""+ifClause1+"\" schema"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
validate24.errors = vErrors;
return false;
}
var _valid0 = _errs13 === errors;
valid0 = _valid0;
ifClause0 = "else";
}
if(!valid0){
const err3 = {instancePath,schemaPath:"#/if",keyword:"if",params:{failingKeyword: ifClause0},message:"must match \""+ifClause0+"\" schema"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
validate24.errors = vErrors;
return false;
}
if(errors === 0){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing3;
if((data.type === undefined) && (missing3 = "type")){
validate24.errors = [{instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: missing3},message:"must have required property '"+missing3+"'"}];
return false;
}
else {
if(data.type !== undefined){
let data19 = data.type;
if(!(((data19 === "door") || (data19 === "window")) || (data19 === "radiator"))){
validate24.errors = [{instancePath:instancePath+"/type",schemaPath:"#/properties/type/enum",keyword:"enum",params:{allowedValues: schema25.properties.type.enum},message:"must be equal to one of the allowed values"}];
return false;
}
}
}
}
else {
validate24.errors = [{instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
validate24.errors = vErrors;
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
if(!((((((((key0 === "height") || (key0 === "outline")) || (key0 === "outlineSrc")) || (key0 === "cornerSrc")) || (key0 === "entry")) || (key0 === "northDeg")) || (key0 === "slopes")) || (key0 === "openings"))){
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
if(data.outlineSrc !== undefined){
let data4 = data.outlineSrc;
const _errs10 = errors;
if(!(((data4 === "measured") || (data4 === "spec")) || (data4 === "estimated"))){
validate11.errors = [{instancePath:instancePath+"/outlineSrc",schemaPath:"#/definitions/source/enum",keyword:"enum",params:{allowedValues: schema14.enum},message:"must be equal to one of the allowed values"}];
return false;
}
var valid0 = _errs10 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.cornerSrc !== undefined){
let data5 = data.cornerSrc;
const _errs12 = errors;
if(!(((data5 === "measured") || (data5 === "spec")) || (data5 === "estimated"))){
validate11.errors = [{instancePath:instancePath+"/cornerSrc",schemaPath:"#/definitions/source/enum",keyword:"enum",params:{allowedValues: schema14.enum},message:"must be equal to one of the allowed values"}];
return false;
}
var valid0 = _errs12 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.entry !== undefined){
const _errs14 = errors;
if(!(validate14(data.entry, {instancePath:instancePath+"/entry",parentData:data,parentDataProperty:"entry",rootData}))){
vErrors = vErrors === null ? validate14.errors : vErrors.concat(validate14.errors);
errors = vErrors.length;
}
var valid0 = _errs14 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.northDeg !== undefined){
let data7 = data.northDeg;
const _errs15 = errors;
const _errs16 = errors;
if(errors === _errs16){
if((typeof data7 == "number") && (isFinite(data7))){
if(data7 < 0 || isNaN(data7)){
validate11.errors = [{instancePath:instancePath+"/northDeg",schemaPath:"#/definitions/direction/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"}];
return false;
}
else {
if(data7 >= 360 || isNaN(data7)){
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
var valid0 = _errs15 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.slopes !== undefined){
let data8 = data.slopes;
const _errs18 = errors;
if(errors === _errs18){
if(Array.isArray(data8)){
if(data8.length > 100){
validate11.errors = [{instancePath:instancePath+"/slopes",schemaPath:"#/properties/slopes/maxItems",keyword:"maxItems",params:{limit: 100},message:"must NOT have more than 100 items"}];
return false;
}
else {
var valid7 = true;
const len2 = data8.length;
for(let i2=0; i2<len2; i2++){
let data9 = data8[i2];
const _errs20 = errors;
if(errors === _errs20){
if(data9 && typeof data9 == "object" && !Array.isArray(data9)){
let missing1;
if((((data9.wall === undefined) && (missing1 = "wall")) || ((data9.knee === undefined) && (missing1 = "knee"))) || ((data9.angle === undefined) && (missing1 = "angle"))){
validate11.errors = [{instancePath:instancePath+"/slopes/" + i2,schemaPath:"#/properties/slopes/items/required",keyword:"required",params:{missingProperty: missing1},message:"must have required property '"+missing1+"'"}];
return false;
}
else {
const _errs22 = errors;
for(const key1 in data9){
if(!(((key1 === "wall") || (key1 === "knee")) || (key1 === "angle"))){
validate11.errors = [{instancePath:instancePath+"/slopes/" + i2,schemaPath:"#/properties/slopes/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs22 === errors){
if(data9.wall !== undefined){
let data10 = data9.wall;
const _errs23 = errors;
if(!(((typeof data10 == "number") && (!(data10 % 1) && !isNaN(data10))) && (isFinite(data10)))){
validate11.errors = [{instancePath:instancePath+"/slopes/" + i2+"/wall",schemaPath:"#/properties/slopes/items/properties/wall/type",keyword:"type",params:{type: "integer"},message:"must be integer"}];
return false;
}
if(errors === _errs23){
if((typeof data10 == "number") && (isFinite(data10))){
if(data10 > 99 || isNaN(data10)){
validate11.errors = [{instancePath:instancePath+"/slopes/" + i2+"/wall",schemaPath:"#/properties/slopes/items/properties/wall/maximum",keyword:"maximum",params:{comparison: "<=", limit: 99},message:"must be <= 99"}];
return false;
}
else {
if(data10 < 0 || isNaN(data10)){
validate11.errors = [{instancePath:instancePath+"/slopes/" + i2+"/wall",schemaPath:"#/properties/slopes/items/properties/wall/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"}];
return false;
}
}
}
}
var valid8 = _errs23 === errors;
}
else {
var valid8 = true;
}
if(valid8){
if(data9.knee !== undefined){
const _errs25 = errors;
if(!(validate20(data9.knee, {instancePath:instancePath+"/slopes/" + i2+"/knee",parentData:data9,parentDataProperty:"knee",rootData}))){
vErrors = vErrors === null ? validate20.errors : vErrors.concat(validate20.errors);
errors = vErrors.length;
}
var valid8 = _errs25 === errors;
}
else {
var valid8 = true;
}
if(valid8){
if(data9.angle !== undefined){
const _errs26 = errors;
if(!(validate22(data9.angle, {instancePath:instancePath+"/slopes/" + i2+"/angle",parentData:data9,parentDataProperty:"angle",rootData}))){
vErrors = vErrors === null ? validate22.errors : vErrors.concat(validate22.errors);
errors = vErrors.length;
}
var valid8 = _errs26 === errors;
}
else {
var valid8 = true;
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
var valid7 = _errs20 === errors;
if(!valid7){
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
var valid0 = _errs18 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.openings !== undefined){
let data13 = data.openings;
const _errs27 = errors;
if(errors === _errs27){
if(data13 && typeof data13 == "object" && !Array.isArray(data13)){
if(Object.keys(data13).length > 40){
validate11.errors = [{instancePath:instancePath+"/openings",schemaPath:"#/properties/openings/maxProperties",keyword:"maxProperties",params:{limit: 40},message:"must NOT have more than 40 properties"}];
return false;
}
else {
const _errs29 = errors;
for(const key2 in data13){
if(!(pattern0.test(key2))){
validate11.errors = [{instancePath:instancePath+"/openings",schemaPath:"#/properties/openings/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs29 === errors){
var valid9 = true;
for(const key3 in data13){
if(pattern0.test(key3)){
const _errs30 = errors;
if(!(validate24(data13[key3], {instancePath:instancePath+"/openings/" + key3.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data13,parentDataProperty:key3,rootData}))){
vErrors = vErrors === null ? validate24.errors : vErrors.concat(validate24.errors);
errors = vErrors.length;
}
var valid9 = _errs30 === errors;
if(!valid9){
break;
}
}
}
}
}
}
else {
validate11.errors = [{instancePath:instancePath+"/openings",schemaPath:"#/properties/openings/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
var valid0 = _errs27 === errors;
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

const schema26 = {"type":"object","additionalProperties":false,"required":["name","d","h","assembled"],"properties":{"name":{"type":"string","minLength":1,"maxLength":100},"kind":{"enum":["wardrobe","shelf","dresser","bed","sofa","table","chair","box"]},"w":{"$ref":"#/definitions/length"},"d":{"$ref":"#/definitions/length"},"h":{"$ref":"#/definitions/length"},"frontH":{"$ref":"#/definitions/length"},"assembled":{"enum":["lying","standing","placed"]},"assemblyHeight":{"$ref":"#/definitions/length"},"transportParts":{"type":"array","maxItems":20,"items":{"type":"object","additionalProperties":false,"required":["w","d","h"],"properties":{"w":{"$ref":"#/definitions/length"},"d":{"$ref":"#/definitions/length"},"h":{"$ref":"#/definitions/length"}}}}}};
const func2 = Object.prototype.hasOwnProperty;

function validate39(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(errors === 0){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if(((((data.name === undefined) && (missing0 = "name")) || ((data.d === undefined) && (missing0 = "d"))) || ((data.h === undefined) && (missing0 = "h"))) || ((data.assembled === undefined) && (missing0 = "assembled"))){
validate39.errors = [{instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: missing0},message:"must have required property '"+missing0+"'"}];
return false;
}
else {
const _errs1 = errors;
for(const key0 in data){
if(!(func2.call(schema26.properties, key0))){
validate39.errors = [{instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"}];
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
validate39.errors = [{instancePath:instancePath+"/name",schemaPath:"#/properties/name/maxLength",keyword:"maxLength",params:{limit: 100},message:"must NOT have more than 100 characters"}];
return false;
}
else {
if(data0.length < 1){
validate39.errors = [{instancePath:instancePath+"/name",schemaPath:"#/properties/name/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"}];
return false;
}
}
}
else {
validate39.errors = [{instancePath:instancePath+"/name",schemaPath:"#/properties/name/type",keyword:"type",params:{type: "string"},message:"must be string"}];
return false;
}
}
var valid0 = _errs2 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.kind !== undefined){
let data1 = data.kind;
const _errs4 = errors;
if(!((((((((data1 === "wardrobe") || (data1 === "shelf")) || (data1 === "dresser")) || (data1 === "bed")) || (data1 === "sofa")) || (data1 === "table")) || (data1 === "chair")) || (data1 === "box"))){
validate39.errors = [{instancePath:instancePath+"/kind",schemaPath:"#/properties/kind/enum",keyword:"enum",params:{allowedValues: schema26.properties.kind.enum},message:"must be equal to one of the allowed values"}];
return false;
}
var valid0 = _errs4 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.w !== undefined){
const _errs5 = errors;
if(!(validate12(data.w, {instancePath:instancePath+"/w",parentData:data,parentDataProperty:"w",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid0 = _errs5 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.d !== undefined){
const _errs6 = errors;
if(!(validate12(data.d, {instancePath:instancePath+"/d",parentData:data,parentDataProperty:"d",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid0 = _errs6 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.h !== undefined){
const _errs7 = errors;
if(!(validate12(data.h, {instancePath:instancePath+"/h",parentData:data,parentDataProperty:"h",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid0 = _errs7 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.frontH !== undefined){
const _errs8 = errors;
if(!(validate12(data.frontH, {instancePath:instancePath+"/frontH",parentData:data,parentDataProperty:"frontH",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid0 = _errs8 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.assembled !== undefined){
let data6 = data.assembled;
const _errs9 = errors;
if(!(((data6 === "lying") || (data6 === "standing")) || (data6 === "placed"))){
validate39.errors = [{instancePath:instancePath+"/assembled",schemaPath:"#/properties/assembled/enum",keyword:"enum",params:{allowedValues: schema26.properties.assembled.enum},message:"must be equal to one of the allowed values"}];
return false;
}
var valid0 = _errs9 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.assemblyHeight !== undefined){
const _errs10 = errors;
if(!(validate12(data.assemblyHeight, {instancePath:instancePath+"/assemblyHeight",parentData:data,parentDataProperty:"assemblyHeight",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid0 = _errs10 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.transportParts !== undefined){
let data8 = data.transportParts;
const _errs11 = errors;
if(errors === _errs11){
if(Array.isArray(data8)){
if(data8.length > 20){
validate39.errors = [{instancePath:instancePath+"/transportParts",schemaPath:"#/properties/transportParts/maxItems",keyword:"maxItems",params:{limit: 20},message:"must NOT have more than 20 items"}];
return false;
}
else {
var valid1 = true;
const len0 = data8.length;
for(let i0=0; i0<len0; i0++){
let data9 = data8[i0];
const _errs13 = errors;
if(errors === _errs13){
if(data9 && typeof data9 == "object" && !Array.isArray(data9)){
let missing1;
if((((data9.w === undefined) && (missing1 = "w")) || ((data9.d === undefined) && (missing1 = "d"))) || ((data9.h === undefined) && (missing1 = "h"))){
validate39.errors = [{instancePath:instancePath+"/transportParts/" + i0,schemaPath:"#/properties/transportParts/items/required",keyword:"required",params:{missingProperty: missing1},message:"must have required property '"+missing1+"'"}];
return false;
}
else {
const _errs15 = errors;
for(const key1 in data9){
if(!(((key1 === "w") || (key1 === "d")) || (key1 === "h"))){
validate39.errors = [{instancePath:instancePath+"/transportParts/" + i0,schemaPath:"#/properties/transportParts/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs15 === errors){
if(data9.w !== undefined){
const _errs16 = errors;
if(!(validate12(data9.w, {instancePath:instancePath+"/transportParts/" + i0+"/w",parentData:data9,parentDataProperty:"w",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid2 = _errs16 === errors;
}
else {
var valid2 = true;
}
if(valid2){
if(data9.d !== undefined){
const _errs17 = errors;
if(!(validate12(data9.d, {instancePath:instancePath+"/transportParts/" + i0+"/d",parentData:data9,parentDataProperty:"d",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid2 = _errs17 === errors;
}
else {
var valid2 = true;
}
if(valid2){
if(data9.h !== undefined){
const _errs18 = errors;
if(!(validate12(data9.h, {instancePath:instancePath+"/transportParts/" + i0+"/h",parentData:data9,parentDataProperty:"h",rootData}))){
vErrors = vErrors === null ? validate12.errors : vErrors.concat(validate12.errors);
errors = vErrors.length;
}
var valid2 = _errs18 === errors;
}
else {
var valid2 = true;
}
}
}
}
}
}
else {
validate39.errors = [{instancePath:instancePath+"/transportParts/" + i0,schemaPath:"#/properties/transportParts/items/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
var valid1 = _errs13 === errors;
if(!valid1){
break;
}
}
}
}
else {
validate39.errors = [{instancePath:instancePath+"/transportParts",schemaPath:"#/properties/transportParts/type",keyword:"type",params:{type: "array"},message:"must be array"}];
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
}
}
}
}
}
else {
validate39.errors = [{instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
validate39.errors = vErrors;
return errors === 0;
}

const schema27 = {"type":"object","additionalProperties":false,"required":["roomId","placements"],"properties":{"roomId":{"type":"string"},"placements":{"type":"array","maxItems":500,"items":{"type":"object","additionalProperties":false,"required":["itemId","x","y","z","rot"],"properties":{"itemId":{"type":"string"},"x":{"$ref":"#/definitions/coordinate"},"y":{"$ref":"#/definitions/coordinate"},"z":{"type":"number","minimum":0,"maximum":5000},"rot":{"$ref":"#/definitions/direction"}}}}}};

function validate51(data, {instancePath="", parentData, parentDataProperty, rootData=data}={}){
let vErrors = null;
let errors = 0;
if(errors === 0){
if(data && typeof data == "object" && !Array.isArray(data)){
let missing0;
if(((data.roomId === undefined) && (missing0 = "roomId")) || ((data.placements === undefined) && (missing0 = "placements"))){
validate51.errors = [{instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: missing0},message:"must have required property '"+missing0+"'"}];
return false;
}
else {
const _errs1 = errors;
for(const key0 in data){
if(!((key0 === "roomId") || (key0 === "placements"))){
validate51.errors = [{instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs1 === errors){
if(data.roomId !== undefined){
const _errs2 = errors;
if(typeof data.roomId !== "string"){
validate51.errors = [{instancePath:instancePath+"/roomId",schemaPath:"#/properties/roomId/type",keyword:"type",params:{type: "string"},message:"must be string"}];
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
validate51.errors = [{instancePath:instancePath+"/placements",schemaPath:"#/properties/placements/maxItems",keyword:"maxItems",params:{limit: 500},message:"must NOT have more than 500 items"}];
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
validate51.errors = [{instancePath:instancePath+"/placements/" + i0,schemaPath:"#/properties/placements/items/required",keyword:"required",params:{missingProperty: missing1},message:"must have required property '"+missing1+"'"}];
return false;
}
else {
const _errs8 = errors;
for(const key1 in data2){
if(!(((((key1 === "itemId") || (key1 === "x")) || (key1 === "y")) || (key1 === "z")) || (key1 === "rot"))){
validate51.errors = [{instancePath:instancePath+"/placements/" + i0,schemaPath:"#/properties/placements/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs8 === errors){
if(data2.itemId !== undefined){
const _errs9 = errors;
if(typeof data2.itemId !== "string"){
validate51.errors = [{instancePath:instancePath+"/placements/" + i0+"/itemId",schemaPath:"#/properties/placements/items/properties/itemId/type",keyword:"type",params:{type: "string"},message:"must be string"}];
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
validate51.errors = [{instancePath:instancePath+"/placements/" + i0+"/x",schemaPath:"#/definitions/coordinate/maximum",keyword:"maximum",params:{comparison: "<=", limit: 5000},message:"must be <= 5000"}];
return false;
}
else {
if(data4 < -5000 || isNaN(data4)){
validate51.errors = [{instancePath:instancePath+"/placements/" + i0+"/x",schemaPath:"#/definitions/coordinate/minimum",keyword:"minimum",params:{comparison: ">=", limit: -5000},message:"must be >= -5000"}];
return false;
}
}
}
else {
validate51.errors = [{instancePath:instancePath+"/placements/" + i0+"/x",schemaPath:"#/definitions/coordinate/type",keyword:"type",params:{type: "number"},message:"must be number"}];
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
validate51.errors = [{instancePath:instancePath+"/placements/" + i0+"/y",schemaPath:"#/definitions/coordinate/maximum",keyword:"maximum",params:{comparison: "<=", limit: 5000},message:"must be <= 5000"}];
return false;
}
else {
if(data5 < -5000 || isNaN(data5)){
validate51.errors = [{instancePath:instancePath+"/placements/" + i0+"/y",schemaPath:"#/definitions/coordinate/minimum",keyword:"minimum",params:{comparison: ">=", limit: -5000},message:"must be >= -5000"}];
return false;
}
}
}
else {
validate51.errors = [{instancePath:instancePath+"/placements/" + i0+"/y",schemaPath:"#/definitions/coordinate/type",keyword:"type",params:{type: "number"},message:"must be number"}];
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
validate51.errors = [{instancePath:instancePath+"/placements/" + i0+"/z",schemaPath:"#/properties/placements/items/properties/z/maximum",keyword:"maximum",params:{comparison: "<=", limit: 5000},message:"must be <= 5000"}];
return false;
}
else {
if(data6 < 0 || isNaN(data6)){
validate51.errors = [{instancePath:instancePath+"/placements/" + i0+"/z",schemaPath:"#/properties/placements/items/properties/z/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"}];
return false;
}
}
}
else {
validate51.errors = [{instancePath:instancePath+"/placements/" + i0+"/z",schemaPath:"#/properties/placements/items/properties/z/type",keyword:"type",params:{type: "number"},message:"must be number"}];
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
validate51.errors = [{instancePath:instancePath+"/placements/" + i0+"/rot",schemaPath:"#/definitions/direction/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"}];
return false;
}
else {
if(data7 >= 360 || isNaN(data7)){
validate51.errors = [{instancePath:instancePath+"/placements/" + i0+"/rot",schemaPath:"#/definitions/direction/exclusiveMaximum",keyword:"exclusiveMaximum",params:{comparison: "<", limit: 360},message:"must be < 360"}];
return false;
}
}
}
else {
validate51.errors = [{instancePath:instancePath+"/placements/" + i0+"/rot",schemaPath:"#/definitions/direction/type",keyword:"type",params:{type: "number"},message:"must be number"}];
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
validate51.errors = [{instancePath:instancePath+"/placements/" + i0,schemaPath:"#/properties/placements/items/type",keyword:"type",params:{type: "object"},message:"must be object"}];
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
validate51.errors = [{instancePath:instancePath+"/placements",schemaPath:"#/properties/placements/type",keyword:"type",params:{type: "array"},message:"must be array"}];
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
validate51.errors = [{instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
validate51.errors = vErrors;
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
if(!(((((key0 === "schemaVersion") || (key0 === "rooms")) || (key0 === "items")) || (key0 === "access")) || (key0 === "layouts"))){
validate10.errors = [{instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs1 === errors){
if(data.schemaVersion !== undefined){
const _errs2 = errors;
if(5 !== data.schemaVersion){
validate10.errors = [{instancePath:instancePath+"/schemaVersion",schemaPath:"#/properties/schemaVersion/const",keyword:"const",params:{allowedValue: 5},message:"must be equal to constant"}];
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
if(!(validate39(data3[key4], {instancePath:instancePath+"/items/" + key4.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data3,parentDataProperty:key4,rootData}))){
vErrors = vErrors === null ? validate39.errors : vErrors.concat(validate39.errors);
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
if(data.access !== undefined){
let data5 = data.access;
const _errs11 = errors;
if(errors === _errs11){
if(data5 && typeof data5 == "object" && !Array.isArray(data5)){
const _errs13 = errors;
for(const key5 in data5){
if(!((key5 === "house") || (key5 === "flat"))){
validate10.errors = [{instancePath:instancePath+"/access",schemaPath:"#/properties/access/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key5},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs13 === errors){
if(data5.house !== undefined){
const _errs14 = errors;
if(!(validate14(data5.house, {instancePath:instancePath+"/access/house",parentData:data5,parentDataProperty:"house",rootData}))){
vErrors = vErrors === null ? validate14.errors : vErrors.concat(validate14.errors);
errors = vErrors.length;
}
var valid3 = _errs14 === errors;
}
else {
var valid3 = true;
}
if(valid3){
if(data5.flat !== undefined){
const _errs15 = errors;
if(!(validate14(data5.flat, {instancePath:instancePath+"/access/flat",parentData:data5,parentDataProperty:"flat",rootData}))){
vErrors = vErrors === null ? validate14.errors : vErrors.concat(validate14.errors);
errors = vErrors.length;
}
var valid3 = _errs15 === errors;
}
else {
var valid3 = true;
}
}
}
}
else {
validate10.errors = [{instancePath:instancePath+"/access",schemaPath:"#/properties/access/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
var valid0 = _errs11 === errors;
}
else {
var valid0 = true;
}
if(valid0){
if(data.layouts !== undefined){
let data8 = data.layouts;
const _errs16 = errors;
if(errors === _errs16){
if(data8 && typeof data8 == "object" && !Array.isArray(data8)){
if(Object.keys(data8).length > 50){
validate10.errors = [{instancePath:instancePath+"/layouts",schemaPath:"#/properties/layouts/maxProperties",keyword:"maxProperties",params:{limit: 50},message:"must NOT have more than 50 properties"}];
return false;
}
else {
const _errs18 = errors;
for(const key6 in data8){
if(!(pattern0.test(key6))){
validate10.errors = [{instancePath:instancePath+"/layouts",schemaPath:"#/properties/layouts/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key6},message:"must NOT have additional properties"}];
return false;
break;
}
}
if(_errs18 === errors){
var valid4 = true;
for(const key7 in data8){
if(pattern0.test(key7)){
const _errs19 = errors;
if(!(validate51(data8[key7], {instancePath:instancePath+"/layouts/" + key7.replace(/~/g, "~0").replace(/\//g, "~1"),parentData:data8,parentDataProperty:key7,rootData}))){
vErrors = vErrors === null ? validate51.errors : vErrors.concat(validate51.errors);
errors = vErrors.length;
}
var valid4 = _errs19 === errors;
if(!valid4){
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
var valid0 = _errs16 === errors;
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
validate10.errors = [{instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"}];
return false;
}
}
validate10.errors = vErrors;
return errors === 0;
}

