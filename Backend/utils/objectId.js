// mongoose.isValidObjectId chấp nhận cả chuỗi 12 ký tự bất kỳ; ở biên API chỉ nhận dạng 24 ký tự hex.
const OBJECT_ID_HEX = /^[0-9a-f]{24}$/i;

const isObjectIdString = (value) => typeof value === 'string' && OBJECT_ID_HEX.test(value);

module.exports = { isObjectIdString };
