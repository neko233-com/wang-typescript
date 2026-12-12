//! Single-instance, synchronous JSON bridge for the browser and Node.js.
use serde_json::{json, Value};
use std::{cell::RefCell, path::Path};
use wang_core::{
    editor::{highlights, utf16_map, Index},
    formatter::{format_source, validate_syntax},
};

thread_local! {
    static BUFFER: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

#[no_mangle]
pub extern "C" fn reserve(len: usize) -> *mut u8 {
    BUFFER.with_borrow_mut(|buf| {
        buf.resize(len, 0);
        buf.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn execute() -> usize {
    BUFFER.with_borrow_mut(|buf| {
        let response = match serde_json::from_slice(buf)
            .map_err(|e| e.to_string())
            .and_then(request)
        {
            Ok(value) => json!({"value": value}),
            Err(error) => json!({"error": error}),
        };
        *buf = response.to_string().into_bytes();
        buf.len()
    })
}

#[no_mangle]
pub extern "C" fn result_ptr() -> *const u8 {
    BUFFER.with_borrow(|buf| buf.as_ptr())
}

fn request(data: Value) -> Result<Value, String> {
    let text = data["text"].as_str().ok_or("Missing source")?;
    match data["op"].as_str() {
        Some("format") => {
            let path = Path::new("editor.wang");
            validate_syntax(path, text)?;
            let result = format_source(text);
            validate_syntax(path, &result.text)?;
            Ok(Value::String(result.text))
        }
        Some("highlight") => {
            let positions = utf16_map(text);
            Ok(Value::Array(
                highlights(text)
                    .into_iter()
                    .map(
                        |(a, b, kind)| json!({"start":positions[a],"end":positions[b],"kind":kind}),
                    )
                    .collect(),
            ))
        }
        Some("symbols") => Ok(json!(Index::new(text)?.symbols)),
        Some("rename") => {
            let at = data["offset"].as_u64().ok_or("Missing offset")? as usize;
            let name = data["name"].as_str().ok_or("Missing name")?;
            Ok(json!(Index::new(text)?.query(at, Some(name))?))
        }
        _ => Err("Unknown Wang editor operation".into()),
    }
}
