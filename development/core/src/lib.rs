use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use wasm_bindgen::prelude::*;

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct Table {
    header: Vec<String>,
    rows: Vec<Vec<String>>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    issues: Vec<Vec<usize>>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Request {
    catalog: Table,
    supplier: Table,
    sku_column: usize,
    price_column: usize,
    threshold: f64,
}
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Change {
    id: usize,
    sku: String,
    old: String,
    raw: String,
    new_price: String,
    status: String,
    reason: String,
    row: Option<usize>,
}
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Report {
    results: Vec<Change>,
    price_index: usize,
}
fn cents(raw: &str) -> Option<u64> {
    let s = raw.trim();
    let (whole, fraction) = s.split_once('.').unwrap_or((s, ""));
    if whole.is_empty() || whole.len() > 10 || !whole.bytes().all(|x| x.is_ascii_digit())
        || fraction.len() > 2 || !fraction.bytes().all(|x| x.is_ascii_digit())
        || (s.contains('.') && fraction.is_empty()) { return None; }
    let fractional = match fraction.len() {
        0 => 0, 1 => fraction.parse::<u64>().ok()? * 10, _ => fraction.parse().ok()?,
    };
    whole.parse::<u64>().ok()?.checked_mul(100)?.checked_add(fractional)
}
fn money(n: u64) -> String { format!("{}.{:02}", n / 100, n % 100) }
fn column(t: &Table, names: &[&str]) -> Result<usize, String> {
    t.header.iter().position(|h| names.contains(&h.trim().to_ascii_lowercase().as_str()))
        .ok_or_else(|| format!("Missing column: {}", names.join(" / ")))
}
fn validate(t: &Table) -> Result<(), String> {
    if t.header.is_empty() || t.rows.iter().any(|r| r.len() != t.header.len()) {
        return Err("Invalid table shape".into());
    }
    Ok(())
}
fn groups(t: &Table, col: usize) -> HashMap<&str, Vec<usize>> {
    let mut map = HashMap::<&str, Vec<usize>>::new();
    for (i, row) in t.rows.iter().enumerate() {
        if !row[col].trim().is_empty() { map.entry(&row[col]).or_default().push(i); }
    }
    map
}
fn scan(req: Request) -> Result<Report, String> {
    let Request { catalog, supplier, sku_column, price_column, threshold } = req;
    validate(&catalog)?; validate(&supplier)?;
    let cs = column(&catalog, &["variant sku", "sku"])?;
    let cp = column(&catalog, &["variant price", "price"])?;
    let handle = column(&catalog, &["handle", "url handle"])?;
    if sku_column == price_column || sku_column >= supplier.header.len() || price_column >= supplier.header.len()
        || !threshold.is_finite() || threshold <= 0.0 { return Err("Invalid mapping or threshold".into()); }
    let a = groups(&catalog, cs); let b = groups(&supplier, sku_column);
    let mut results = Vec::with_capacity(supplier.rows.len());
    for (id, r) in supplier.rows.iter().enumerate() {
        let sku = &r[sku_column]; let raw = &r[price_column];
        let matches = a.get(sku.as_str()).map(Vec::as_slice).unwrap_or_default();
        let row = (matches.len() == 1).then(|| matches[0]);
        let old = row.map(|i| catalog.rows[i][cp].as_str()).unwrap_or("");
        let before = cents(old); let after = cents(raw);
        let unsupported = supplier.issues.get(id).is_some_and(|v| v.contains(&sku_column) || v.contains(&price_column));
        let (status, reason) = if unsupported { ("blocked","Unsupported Excel cell") }
        else if sku.trim().is_empty() { ("blocked","Missing SKU") }
        else if matches.len() > 1 || b.get(sku.as_str()).is_some_and(|v| v.len() > 1) { ("blocked","Duplicate SKU") }
        else if let Some(i) = row {
            if catalog.rows[i][handle].trim().is_empty() { ("blocked","Missing product handle") }
            else if let (Some(x), Some(y)) = (before, after) {
                if x == y { ("same","No price change") }
                else if x == 0 || y == 0 || (x.abs_diff(y) as f64)*100.0 > (x as f64)*threshold { ("review","Zero price or change beyond threshold") }
                else { ("ready","Within threshold") }
            } else { ("blocked","Invalid or ambiguous price (use 12.34)") }
        } else { ("blocked","SKU not found in catalogue") };
        results.push(Change { id, sku: sku.clone(), old: old.into(), raw: raw.clone(), new_price: after.map(money).unwrap_or_default(), status:status.into(), reason:reason.into(), row });
    }
    Ok(Report {results, price_index:cp})
}
fn apply(mut catalog: Table, report: Report, approved: HashSet<usize>) -> Result<Table,String> {
    validate(&catalog)?;
    if report.price_index != column(&catalog,&["variant price","price"])? {return Err("Invalid price column".into());}
    let mut count=0;
    for c in report.results {
        if approved.contains(&c.id) && matches!(c.status.as_str(),"ready"|"review") {
            let idx=c.row.ok_or("Missing target row")?;
            let row=catalog.rows.get_mut(idx).ok_or("Invalid row")?;
            if row[report.price_index]!=c.old || cents(&c.new_price).is_none() {return Err("Stale or invalid change".into());}
            row[report.price_index]=c.new_price;count+=1;
        }
    }
    if count==0 {return Err("Select at least one eligible price change.".into());}
    Ok(catalog)
}
#[wasm_bindgen]
pub fn scan_json(input: &str) -> Result<String, JsError> {
    let req:Request=serde_json::from_str(input).map_err(|e|JsError::new(&e.to_string()))?;
    let result=scan(req).map_err(|e|JsError::new(&e))?;
    serde_json::to_string(&result).map_err(|e|JsError::new(&e.to_string()))
}
#[derive(Deserialize)]
struct ApplyRequest { catalog:Table, report:Report, approved:HashSet<usize> }
#[wasm_bindgen]
pub fn apply_json(input:&str)->Result<String,JsError>{
    let req:ApplyRequest=serde_json::from_str(input).map_err(|e|JsError::new(&e.to_string()))?;
    let result=apply(req.catalog,req.report,req.approved).map_err(|e|JsError::new(&e))?;
    serde_json::to_string(&result).map_err(|e|JsError::new(&e.to_string()))
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn parses_exact_cents(){assert_eq!(cents("001.20"),Some(120));for s in ["1e3","1,000","-1","1.","12.345",""]{assert_eq!(cents(s),None);}}
    #[test] fn preserves_non_price_cells(){
        let req:Request=serde_json::from_str(r#"{"catalog":{"header":["Handle","SKU","Price","Barcode"],"rows":[["a","001","10","000123"],["b","002","20","000124"]]},"supplier":{"header":["SKU","Price"],"rows":[["001","11"],["002","0"],["1","12"]]},"skuColumn":0,"priceColumn":1,"threshold":30}"#).unwrap();
        let original=req.catalog.clone();let report=scan(req).unwrap();
        assert_eq!(report.results.iter().map(|v|v.status.as_str()).collect::<Vec<_>>(),vec!["ready","review","blocked"]);
        let out=apply(original,report,HashSet::from([0])).unwrap();
        assert_eq!(out.rows[0],vec!["a","001","11.00","000123"]);assert_eq!(out.rows[1][2],"20");
    }
}
