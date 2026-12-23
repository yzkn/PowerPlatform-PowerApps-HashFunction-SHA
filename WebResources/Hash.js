/* Message のハッシュ値を計算して Hashed に入れる。照合の欄では、入力した値やファイルのハッシュ値と比べる */
var MyHash = window.MyHash || {};
(function () {
    'use strict';
    const VIEW = 'WebResource_verify';
    const NOT_STORED = '（元の文は保存していません）';
    const MAX_FILE_MB = 200;
    const ALGORITHMS = { 100000000: 'SHA-256', 100000001: 'SHA-384', 100000002: 'SHA-512' };

    let _form = null;
    let _run = 0;
    let _done = '';
    let _view = null;
    let _fileRun = 0;

    const attr = function (name) { return _form.getAttribute(name); };
    const algorithm = function () { return ALGORITHMS[attr('ya_algorithm').getValue()] || 'SHA-256'; };
    const message = function () { return attr('ya_message').getValue(); };
    const state = function () { return algorithm() + '|' + (message() || ''); };

    const digest = async function (name, buffer) {
        const hash = await crypto.subtle.digest(name, buffer);
        return Array.from(new Uint8Array(hash), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    };
    const digestText = function (name, text) { return digest(name, new TextEncoder().encode(text)); };
    const normalize = function (text) { return (text || '').replace(/\s/g, '').toLowerCase(); };

    // 元の文が無い行は計算し直せないので、方式と保存の設定を変えられないようにする
    const lock = function () {
        const stored = message() !== NOT_STORED;
        ['ya_algorithm', 'ya_discardmessage'].forEach(function (name) {
            const control = _form.getControl(name);
            if (control) { control.setDisabled(!stored); }
        });
    };

    const update = async function () {
        const run = ++_run;
        lock();
        const text = message();
        if (text === NOT_STORED) { return; }
        const key = state();
        const value = text ? await digestText(algorithm(), text) : null;
        if (run !== _run) { return; }
        attr('ya_hashed').setValue(value);
        _done = key;
        compare();
    };

    // 止めた保存の後始末が終わるまで、保存し直しても失敗する。間を置いて、数回まで試す
    const saveAgain = function (form, next, retry) {
        window.setTimeout(async function () {
            if (_form !== form || !form.data.entity.getIsDirty()) { return; }
            if (next) {
                form.data.entity.save(next);
                return;
            }
            try {
                await form.data.save();
            } catch (e) {
                if (retry > 1) { saveAgain(form, next, retry - 1); }
            }
        }, 500);
    };

    const onSave = function (executionContext) {
        const args = executionContext.getEventArgs();
        if (message() && message() !== NOT_STORED && state() !== _done) {
            // 計算が終わる前に保存された。いったん止めて、計算の後に保存し直す
            const next = { 2: 'saveandclose', 59: 'saveandnew' }[args.getSaveMode()];
            args.preventDefault();
            const form = _form;
            update().then(function () { saveAgain(form, next, 5); });
            return;
        }
        if (attr('ya_discardmessage').getValue() && message() && message() !== NOT_STORED) {
            attr('ya_message').setValue(NOT_STORED);
            lock();
        }
    };

    // getContentWindow() は、中の HTML を読み込み終える前に返ることがあるので、要素がそろうまで待つ
    const openView = async function (control) {
        for (let i = 0; i < 100; i++) {
            const view = await control.getContentWindow();
            if (view && view.document && view.document.readyState !== 'loading' && view.document.getElementById('result')) { return view; }
            await new Promise(function (resolve) { window.setTimeout(resolve, 100); });
        }
        return null;
    };

    const el = function (id) { return _view.document.getElementById(id); };
    const compare = function () {
        if (!_view) { return; }
        const expected = normalize(el('expected').value);
        const fileHash = el('fileHash').textContent;
        const target = fileHash || attr('ya_hashed').getValue();
        const result = el('result');
        result.className = '';
        if (!expected) {
            result.textContent = '';
        } else if (!target) {
            result.textContent = '比べるハッシュ値がありません。Message を入力するか、ファイルを選択してください。';
        } else if (expected === normalize(target)) {
            result.textContent = '一致しました。';
            result.className = 'ok';
        } else {
            result.textContent = expected.length === target.length ? '一致しません。' : '一致しません。ハッシュ値の長さが違います。アルゴリズムを確認してください。';
            result.className = 'ng';
        }
        el('target').textContent = fileHash ? '比較の対象: ファイル' : '比較の対象: この行の Hashed';
    };

    const hashFile = async function () {
        if (!_view) { return; }
        const run = ++_fileRun;
        const file = el('file').files[0];
        el('fileHash').textContent = '';
        el('fileStatus').textContent = '';
        el('clear').hidden = !file;
        compare();
        if (!file) { return; }
        if (file.size > MAX_FILE_MB * 1024 * 1024) {
            el('fileStatus').textContent = 'ファイルが大きすぎます。' + MAX_FILE_MB + ' MB 以下のファイルを選択してください。';
            return;
        }
        el('fileStatus').textContent = '計算しています。';
        try {
            const name = algorithm();
            const hash = await digest(name, await file.arrayBuffer());
            if (run !== _fileRun) { return; }
            el('fileHash').textContent = hash;
            el('fileStatus').textContent = name;
        } catch (e) {
            if (run === _fileRun) { el('fileStatus').textContent = 'ファイルを読み取れませんでした。'; }
        }
        compare();
    };

    const bindView = async function (form) {
        const control = form.getControl(VIEW);
        const view = control && await openView(control);
        if (!view || _form !== form) { return; }
        _view = view;
        el('expected').oninput = compare;
        el('file').onchange = hashFile;
        el('clear').onclick = function () { el('file').value = ''; hashFile(); el('file').focus(); };
        // フォームが描画し直されて照合の欄だけが読み込み直されたときは、つなぎ直す
        view.addEventListener('pagehide', function () {
            if (_view !== view) { return; }
            _view = null;
            _fileRun++;
            window.setTimeout(function () {
                if (_form === form && !_view) { bindView(form).catch(function () { }); }
            }, 500);
        }, { once: true });
        compare();
    };

    const onAlgorithmChange = async function () {
        await update();
        await hashFile();
    };

    this.formOnLoad = async function (executionContext) {
        const form = executionContext.getFormContext();
        _form = form;
        _view = null;
        _run++;
        _fileRun++;
        _done = message() ? state() : '';
        lock();
        [['ya_message', update], ['ya_algorithm', onAlgorithmChange]].forEach(function (x) {
            attr(x[0]).removeOnChange(x[1]);
            attr(x[0]).addOnChange(x[1]);
        });
        form.data.entity.removeOnSave(onSave);
        form.data.entity.addOnSave(onSave);

        await bindView(form);
    };
    this.digestText = digestText;
}).call(MyHash);
