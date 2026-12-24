package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestLAN(t *testing.T) {
	page = []byte(strings.Replace(string(page), "window.PENTAS_LAN=false;", "window.PENTAS_LAN=true;", 1))
	dir := t.TempDir()
	room, err := openRoom(dir, []string{"http://192.168.0.7:8787"})
	if err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(room)
	defer srv.Close()
	client := &http.Client{Timeout: time.Second * 3, Transport: &http.Transport{}}
	call := func(path, body, token string, want int) map[string]any {
		t.Helper()
		m := "GET"
		if body != "" {
			m = "POST"
		}
		req, _ := http.NewRequest(m, srv.URL+path, strings.NewReader(body))
		req.Header.Set("X-Operator", token)
		req.Header.Set("X-Pentas", "1")
		req.Header.Set("Origin", srv.URL)
		resp, e := client.Do(req)
		if e != nil {
			t.Fatal(e)
		}
		defer resp.Body.Close()
		if resp.StatusCode != want {
			t.Fatalf("status %d expected %d", resp.StatusCode, want)
		}
		if want >= 400 && want != 409 {
			return nil
		}
		var val map[string]any
		if e = json.NewDecoder(resp.Body).Decode(&val); e != nil {
			t.Fatal(e)
		}
		return val
	}
	const api = "/api/state"
	const input = `{"rev":0,"state":{"index":0,"start":1234000.5,"elapsed":25.5,"extra":0,"items":[{"title":"Pembukaan","mode":"down","dur":300}],"msg":{"text":"Sisa 5 menit"}}}`
	res, err := client.Get(srv.URL + "/?view=stage")
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(res.Body)
	res.Body.Close()
	if !strings.Contains(string(b), "window.PENTAS_LAN=true;") {
		t.Fatal("mode")
	}
	call(api, input, "", 403)
	op := call(api, input, room.key, 200)
	if op["operator"] != true || op["rev"] != float64(1) {
		t.Fatal("operator")
	}
	view := call(api+"?rev=0&screen=phone", "", "", 200)
	if view["operator"] != false || view["state"].(map[string]any)["msg"].(map[string]any)["text"] != "Sisa 5 menit" {
		t.Fatal("viewer")
	}
	if call(api+"?rev=1", "", room.key, 200)["screens"] != float64(1) {
		t.Fatal("counter")
	}
	call(api, input, room.key, 409)
	call(api, "{}", room.key, 400)
	call("/rundown.json", "", "", 404)
	r2, e := openRoom(dir, room.hosts)
	if e != nil || r2.key == room.key || r2.saved.Rev != 1 {
		t.Fatal("restore", e)
	}
	if isLocal("8.8.8.8") || !isLocal("192.168.1.16") || !isLocal("127.0.0.1") {
		t.Fatal("scope")
	}
}

func TestRoomSeparation(t *testing.T) {
	room, err := openRoom(t.TempDir(), []string{"http://192.168.0.7:8787"})
	if err != nil {
		t.Fatal(err)
	}
	room.saved = Snapshot{Rev: 2, State: json.RawMessage(`{"name":"main","messages":[{"text":"draft"}],"rooms":[{"rid":"a","name":"Second","items":[{"dur":60}],"messages":[{"text":"unpublished"}]},{"rid":"b","name":"Other"}]}`)}
	for _, test := range []struct{ room, expected, exclude string }{{"main", "main", "Second"}, {"a", "Second", "Other"}, {"b", "Other", "Second"}} {
		req := httptest.NewRequest("GET", "http://127.0.0.1:8787/api/state?room="+test.room, nil)
		req.RemoteAddr = "127.0.0.1:40000"
		w := httptest.NewRecorder()
		room.ServeHTTP(w, req)
		got := w.Body.String()
		if w.Code != 200 || !strings.Contains(got, test.expected) || strings.Contains(got, test.exclude) || strings.Contains(got, "messages") {
			t.Fatalf("unexpected room data: %s", got)
		}
	}
}

func TestDisplayAndTriggerPersistence(t *testing.T) {
	for _, mode := range []string{"down", "up", "clock", "downClock", "upClock", "hidden"} {
		payload := json.RawMessage(`{"index":0,"items":[{"title":"Stage Prompt","dur":360,"mode":"` + mode + `","trigger":"scheduled","at":"09:45","due":1800000000000}],"msg":{"text":"Sisa 5 menit","fullscreen":true}}`)
		if !valid(payload) {
			t.Fatal(mode)
		}
		dir := t.TempDir()
		r, err := openRoom(dir, []string{"http://127.0.0.1:8787"})
		if err != nil {
			t.Fatal(err)
		}
		if err = r.save(Snapshot{Rev: 4, State: payload}); err != nil {
			t.Fatal(err)
		}
		restored, err := openRoom(dir, r.hosts)
		if err != nil || restored.saved.Rev != 4 || string(restored.saved.State) != string(payload) {
			t.Fatal(mode, err)
		}
	}
}

func TestScopedRooms(t *testing.T) {
	r, err := openRoom(t.TempDir(), []string{"http://127.0.0.1:8787"})
	if err != nil {
		t.Fatal(err)
	}
	call := func(path, token string, body any, status int) obj {
		t.Helper()
		m, b := "GET", ""
		if body != nil {
			m = "POST"
			b = string(encode(body))
		}
		req := httptest.NewRequest(m, "http://127.0.0.1:8787"+path, strings.NewReader(b))
		req.RemoteAddr = "127.0.0.1:5000"
		req.Header.Set("X-Pentas", "1")
		req.Header.Set("X-Operator", token)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != status {
			t.Fatalf("want %d got %d", status, w.Code)
		}
		var res obj
		if w.Code == 200 && json.Unmarshal(w.Body.Bytes(), &res) != nil {
			t.Fatal("invalid response")
		}
		return res
	}
	var root obj
	json.Unmarshal(r.saved.State, &root)
	root["rooms"] = json.RawMessage(`[{"name":"Second","rid":"b","index":0,"elapsed":0,"items":[{"id":"abc","dur":300,"title":"Session B","notes":"internal","mode":"down"}],"messages":[]},{"name":"Third","rid":"c","index":0,"items":[{"id":"xyz","dur":300,"title":"Session C","mode":"up"}]}]`)
	const b = "/api/state?room=b"
	admin := call(b, r.key, Snapshot{Rev: 0, State: encode(root)}, 200)
	var links map[string]string
	json.Unmarshal(admin["links"], &links)
	for _, k := range scopes {
		if links[k] == "" {
			t.Fatal("missing link")
		}
	}
	call(b, links["ask"], Snapshot{Rev: 1, State: encode(root)}, 403)
	call("/api/state?room=c", links["control"], Snapshot{Rev: 1, State: encode(root)}, 403)
	call("/api/question?room=c", links["ask"], map[string]string{"body": "draft"}, 403)
	call("/api/question?room=b", links["ask"], map[string]string{"body": "question", "author": "MC"}, 204)
	for _, role := range []string{"ask", "viewer", "operator", "moderator", "control"} {
		resp := call(b, links[role], nil, 200)
		state := string(resp["state"])
		if strings.Contains(state, "Session C") || strings.Contains(state, "Demo Acara Tahunan") || resp["links"] != nil {
			t.Fatal("leak", role)
		}
		if (role == "ask" || role == "viewer" || role == "operator") && strings.Contains(state, "question") {
			t.Fatal("draft exposed", role)
		}
		if (role == "ask" || role == "viewer" || role == "moderator") && strings.Contains(state, "internal") {
			t.Fatal("notes exposed", role)
		}
	}
	var mod obj
	json.Unmarshal(call(b, links["moderator"], nil, 200)["state"], &mod)
	mod["msg"] = json.RawMessage(`{"text":"question — MC"}`)
	mod["name"] = encode("Forbidden")
	mod["start"] = encode(100)
	call(b, links["moderator"], Snapshot{Rev: 2, State: encode(mod)}, 200)
	var op obj
	json.Unmarshal(call(b, links["operator"], nil, 200)["state"], &op)
	if op["start"] != nil || strval(op["name"]) != "Second" {
		t.Fatal("moderator changed timer")
	}
	op["msg"] = encode(nil)
	op["start"] = encode(900)
	call(b, links["operator"], Snapshot{Rev: 3, State: encode(op)}, 200)
	var screen obj
	json.Unmarshal(call(b, "", nil, 200)["state"], &screen)
	if string(screen["start"]) != "900" || !strings.Contains(string(screen["msg"]), "question") {
		t.Fatal("operator wrote message or timer did not start")
	}
	var ctl obj
	json.Unmarshal(call(b, links["control"], nil, 200)["state"], &ctl)
	ctl["name"] = encode("Second edited")
	call(b, links["control"], Snapshot{Rev: 4, State: encode(ctl)}, 200)
	if !strings.Contains(string(r.saved.State), "Second edited") || !strings.Contains(string(r.saved.State), "Session C") {
		t.Fatal("controller lost another room")
	}
}

func TestNestedRoomValidation(t *testing.T) {
	base := `{"index":0,"items":[{"title":"Main","mode":"down","dur":60}]`
	child := `{"rid":"a","index":0,"items":[{"title":"Second","mode":"up","dur":30}]}`
	for _, tc := range []struct {
		rooms string
		ok    bool
	}{
		{child, true}, {child + "," + child, false}, {`{"rid":"b","index":0,"items":[]}`, false}, {strings.Replace(child, `"a"`, `"main"`, 1), false},
	} {
		if valid(json.RawMessage(base+`,"rooms":[`+tc.rooms+`]}`)) != tc.ok {
			t.Fatal(tc.rooms)
		}
	}
}
